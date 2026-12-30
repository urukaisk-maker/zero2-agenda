// Edge Function: aprovisiona el buzón PERSONAL @miha.es de Miha Casimiro
// Marín en OVHcloud (Zimbra, API v2) y sincroniza su estado en `profiles`.
//
// Seguridad:
// - El correo es SOLO para Miha: se exige sesión válida Y que la cuenta sea
//   la suya (nombre de titular en los metadatos o, si se define el secret
//   MIHA_MAILBOX_OWNER_EMAIL, ese correo exacto de su cuenta de Agenda).
// - Requiere el JWT (Supabase Auth lo verifica en el gateway y aquí se
//   vuelve a comprobar con getUser).
// - Las claves de OVH (OVH_APPLICATION_KEY / OVH_APPLICATION_SECRET /
//   OVH_CONSUMER_KEY) viven SOLO como secrets de esta Edge Function.
// - La contraseña del buzón llega en el cuerpo, se usa una vez contra OVH
//   y nunca se almacena en la base de datos ni en los logs.
// - La tabla `profiles` se toca con service_role (omite RLS) tras comprobar
//   identidad y titularidad; el navegador solo puede leer su fila.
//
// Acciones (body JSON):
//   { "action": "activate",       "mailboxPassword": "..." }  crear en OVH
//   { "action": "reset_password", "mailboxPassword": "..." }  cambiar clave
//   { "action": "sync_status" }                               reconciliar con OVH
//
// Variables de entorno:
//   OVH_APPLICATION_KEY, OVH_APPLICATION_SECRET, OVH_CONSUMER_KEY (obligatorias)
//   OVH_ZIMBRA_PLATFORM_ID  (si hay varias plataformas; si no, se usa la única)
//   OVH_MAILBOX_OFFER       STARTER (defecto) | PRO
//   OVH_API_ENDPOINT        https://eu.api.ovh.com/v2 (defecto)
//   MIHA_MAILBOX_OWNER_EMAIL correo exacto de la cuenta de Agenda de Miha
//                            (opcional; si se define, manda sobre el nombre)
//   ALLOWED_ORIGINS         orígenes CORS separados por comas (opcional)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  buildMailboxLocalPartCandidates,
  deriveMailboxLocalPart,
  isMihaMailboxOwner,
  mailboxAddress,
  validateMailboxPassword,
} from '../_shared/mailbox.ts';

const PROFILE_COLUMNS =
  'user_id, display_name, mailbox_localpart, mailbox_address, mailbox_status, ovh_account_id, ovh_platform_id, ovh_slot_id, last_error, created_at, updated_at';

const DEFAULT_ALLOWED_ORIGINS = [
  'https://www.miha.es',
  'https://miha.es',
  // Garuda en local sirve por HTTP vía /etc/hosts (sin TLS): la Agenda en
  // http://miha.es también debe poder llamar a esta función.
  'http://miha.es',
  'http://www.miha.es',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

interface OvhConfig {
  applicationKey: string;
  applicationSecret: string;
  consumerKey: string;
  endpoint: string;
  platformId: string;
  offer: string;
}

type AnyRecord = Record<string, any>;

function codedError(code: string, message: string): Error {
  const error = new Error(message) as Error & { code?: string };
  error.code = code;
  return error;
}

function corsHeaders(req: Request): Record<string, string> {
  const allowed = [
    ...DEFAULT_ALLOWED_ORIGINS,
    ...String(Deno.env.get('ALLOWED_ORIGINS') || '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
  ];
  const origin = req.headers.get('origin') || '';
  const isLocalDev = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
  const allowOrigin = origin && (allowed.includes(origin) || isLocalDev) ? origin : allowed[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function jsonResponse(req: Request, status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  });
}

async function sha1Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

// OVH firma el cuerpo exacto enviado; los no-ASCII se escapan a \uXXXX
// (mismo criterio que el nodo oficial de OVH para n8n).
function escapeBodyForSignature(body: unknown): string {
  if (body === undefined || body === null) return '';
  return JSON.stringify(body).replace(/[\u0080-\uFFFF]/g, (match) =>
    '\\u' + match.charCodeAt(0).toString(16).padStart(4, '0'),
  );
}

function getOvhConfig(): OvhConfig {
  let endpoint = String(Deno.env.get('OVH_API_ENDPOINT') || 'https://eu.api.ovh.com/v2').replace(/\/$/, '');
  if (endpoint.endsWith('/1.0')) endpoint = endpoint.slice(0, -4) + '/v2';
  const offer = String(Deno.env.get('OVH_MAILBOX_OFFER') || 'STARTER').toUpperCase();
  return {
    applicationKey: Deno.env.get('OVH_APPLICATION_KEY') || '',
    applicationSecret: Deno.env.get('OVH_APPLICATION_SECRET') || '',
    consumerKey: Deno.env.get('OVH_CONSUMER_KEY') || '',
    endpoint,
    platformId: Deno.env.get('OVH_ZIMBRA_PLATFORM_ID') || '',
    offer: offer === 'PRO' ? 'PRO' : 'STARTER',
  };
}

function ovhAuthBaseUrl(endpoint: string): string {
  return endpoint.endsWith('/v2') ? endpoint.slice(0, -3) + '/1.0' : endpoint;
}

async function ovhServerTimestamp(config: OvhConfig): Promise<number> {
  try {
    const response = await fetch(`${ovhAuthBaseUrl(config.endpoint)}/auth/time`);
    if (response.ok) {
      const value = Number((await response.text()).trim());
      if (Number.isFinite(value) && value > 0) return Math.floor(value);
    }
  } catch {
    /* sin hora del servidor se usa la del reloj de la función */
  }
  return Math.floor(Date.now() / 1000);
}

async function ovhRequest(config: OvhConfig, method: string, path: string, body?: unknown): Promise<any> {
  const url = `${config.endpoint}${path}`;
  const bodyText = body === undefined ? '' : escapeBodyForSignature(body);
  const timestamp = await ovhServerTimestamp(config);
  const signature =
    '$1$' +
    (await sha1Hex(
      [config.applicationSecret, config.consumerKey, method.toUpperCase(), url, bodyText, String(timestamp)].join('+'),
    ));

  const response = await fetch(url, {
    method: method.toUpperCase(),
    headers: {
      'X-Ovh-Application': config.applicationKey,
      'X-Ovh-Consumer': config.consumerKey,
      'X-Ovh-Signature': signature,
      'X-Ovh-Timestamp': String(timestamp),
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: bodyText || undefined,
  });

  const text = await response.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }
  if (!response.ok) {
    const detail =
      (data && (data.message || data.error || data.detail)) || text.slice(0, 300) || `HTTP ${response.status}`;
    throw codedError('ovh_error', `OVH ${response.status}: ${String(detail).slice(0, 300)}`);
  }
  return data;
}

function listFromResponse(data: any): AnyRecord[] {
  if (Array.isArray(data)) return data as AnyRecord[];
  if (Array.isArray(data?.items)) return data.items;
  if (Array.isArray(data?.data)) return data.data;
  if (Array.isArray(data?.results)) return data.results;
  return [];
}

function slotEmail(slot: AnyRecord): string {
  return String(slot?.currentState?.email || slot?.email || '');
}

function slotOffer(slot: AnyRecord): string {
  return String(slot?.currentState?.offer || slot?.offer || '').toUpperCase();
}

function accountEmail(account: AnyRecord): string {
  return String(account?.currentState?.email || account?.email || '').toLowerCase();
}

function accountIdOf(account: AnyRecord): string {
  return String(account?.currentState?.id || account?.id || '');
}

function sanitizeErrorMessage(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return message.replace(/\s+/g, ' ').trim().slice(0, 500) || 'Error desconocido de OVH.';
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function splitDisplayName(displayName: string, email: string): { firstName: string; lastName: string } {
  const clean = String(displayName || '').trim();
  if (!clean || clean.includes('@') || clean.toLowerCase() === email.toLowerCase()) {
    return { firstName: '', lastName: '' };
  }
  const parts = clean.split(/\s+/);
  return { firstName: parts[0] || '', lastName: parts.slice(1).join(' ') || '' };
}

function displayNameOf(user: any, profile: AnyRecord | null): string {
  const metadata = user?.user_metadata || {};
  return (
    profile?.display_name ||
    metadata.full_name ||
    metadata.username ||
    String(user?.email || '').split('@')[0] ||
    ''
  );
}

function isMissingProfilesTable(error: any): boolean {
  return /42P01|PGRST205|profiles|schema cache|does not exist/i.test(`${error?.code || ''} ${error?.message || ''}`);
}

function isUniqueViolation(error: any): boolean {
  return error?.code === '23505' || /duplicate|unique/i.test(String(error?.message || ''));
}

async function loadOrCreateProfile(service: any, user: any, ownerEmail = ''): Promise<AnyRecord> {
  const { data, error } = await service
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('user_id', user.id)
    .maybeSingle();
  if (error) {
    if (isMissingProfilesTable(error)) {
      throw codedError(
        'setup_missing',
        'Falta la tabla profiles en Supabase: ejecuta la sección 6 de frontend/src/lib/seed-schema.sql.',
      );
    }
    throw error;
  }
  if (data) return data;

  const base = deriveMailboxLocalPart(user, ownerEmail);
  const candidates = buildMailboxLocalPartCandidates(base, 25);
  const now = new Date().toISOString();
  for (const localPart of candidates) {
    const address = mailboxAddress(localPart);
    if (!address) continue;
    const payload = {
      user_id: user.id,
      display_name: displayNameOf(user, null),
      mailbox_localpart: localPart,
      mailbox_address: address,
      mailbox_status: 'pending_activation',
      created_at: now,
      updated_at: now,
    };
    const { data: inserted, error: insertError } = await service
      .from('profiles')
      .insert(payload)
      .select(PROFILE_COLUMNS)
      .single();
    if (!insertError && inserted) return inserted;
    if (isMissingProfilesTable(insertError)) {
      throw codedError(
        'setup_missing',
        'Falta la tabla profiles en Supabase: ejecuta la sección 6 de frontend/src/lib/seed-schema.sql.',
      );
    }
    if (isUniqueViolation(insertError)) continue;
    throw insertError;
  }
  throw codedError('address_taken', 'No se pudo reservar una dirección @miha.es única para esta cuenta.');
}

async function updateProfile(service: any, userId: string, patch: AnyRecord): Promise<AnyRecord> {
  const { data, error } = await service
    .from('profiles')
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq('user_id', userId)
    .select(PROFILE_COLUMNS)
    .single();
  if (error) throw error;
  return data;
}

async function syncAuthMailboxMetadata(service: any, user: any, localPart: string): Promise<void> {
  try {
    if (user?.user_metadata?.miha_mailbox_localpart === localPart) return;
    await service.auth.admin.updateUserById(user.id, {
      user_metadata: { ...(user.user_metadata || {}), miha_mailbox_localpart: localPart },
    });
  } catch {
    /* sincronizar el metadato es un extra: el perfil en `profiles` manda */
  }
}

async function resolvePlatformId(config: OvhConfig, profile: AnyRecord | null): Promise<string> {
  if (profile?.ovh_platform_id) return String(profile.ovh_platform_id);
  if (config.platformId) return config.platformId;
  const platforms = listFromResponse(await ovhRequest(config, 'GET', '/zimbra/platform'));
  const ids = platforms.map((platform) => String(platform?.id || '')).filter(Boolean);
  if (ids.length === 1) return ids[0];
  if (ids.length === 0) {
    throw codedError('ovh_platform_missing', 'OVH no devolvió ninguna plataforma Zimbra. Activa primero el Zimbra del dominio miha.es en la consola de OVH.');
  }
  throw codedError('ovh_platform_ambiguous', 'Hay varias plataformas Zimbra en la cuenta de OVH: define OVH_ZIMBRA_PLATFORM_ID en los secrets de la función.');
}

async function findOvhAccount(config: OvhConfig, platformId: string, address: string): Promise<AnyRecord | null> {
  const accounts = listFromResponse(
    await ovhRequest(config, 'GET', `/zimbra/platform/${encodeURIComponent(platformId)}/account`),
  );
  const wanted = address.toLowerCase();
  return accounts.find((account) => accountEmail(account) === wanted) || null;
}

async function markReady(
  service: any,
  user: any,
  profile: AnyRecord,
  platformId: string,
  account: AnyRecord,
  slotId: string,
): Promise<AnyRecord> {
  const ready = await updateProfile(service, user.id, {
    mailbox_status: 'ready',
    ovh_account_id: accountIdOf(account) || profile.ovh_account_id || '',
    ovh_platform_id: platformId,
    ovh_slot_id: slotId || profile.ovh_slot_id || '',
    last_error: null,
  });
  await syncAuthMailboxMetadata(service, user, ready.mailbox_localpart);
  return ready;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(req) });
  }
  if (req.method !== 'POST') {
    return jsonResponse(req, 405, { ok: false, code: 'method_not_allowed', message: 'Método no permitido.' });
  }

  let actingUser: any = null;
  let mailboxOwnerEmail = '';
  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return jsonResponse(req, 500, {
        ok: false,
        code: 'server_not_configured',
        message: 'Faltan las variables de Supabase en la Edge Function.',
      });
    }

    const authHeader = req.headers.get('Authorization') || '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!jwt) {
      return jsonResponse(req, 401, { ok: false, code: 'unauthorized', message: 'Inicia sesión en la Agenda para usar tu correo.' });
    }

    const authClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { persistSession: false },
    });
    const { data: userData, error: userError } = await authClient.auth.getUser(jwt);
    if (userError || !userData?.user) {
      return jsonResponse(req, 401, { ok: false, code: 'unauthorized', message: 'La sesión no es válida o ha caducado. Vuelve a entrar en la Agenda.' });
    }
    actingUser = userData.user;

    // El buzón es solo de Miha Casimiro Marín: ninguna otra cuenta puede
    // reservarlo, activarlo, cambiar su contraseña ni consultar su estado.
    mailboxOwnerEmail = Deno.env.get('MIHA_MAILBOX_OWNER_EMAIL') || '';
    if (!isMihaMailboxOwner(actingUser, mailboxOwnerEmail)) {
      return jsonResponse(req, 403, {
        ok: false,
        code: 'mailbox_restricted',
        message: 'El correo @miha.es es solo para Miha Casimiro Marín.',
      });
    }

    const service = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const body = (await req.json().catch(() => ({}))) as AnyRecord;
    const action = String(body.action || 'activate');
    const mailboxPassword = String(body.mailboxPassword || '');

    if (action === 'activate' || action === 'reset_password') {
      const validation = validateMailboxPassword(mailboxPassword);
      if (!validation.valid) {
        return jsonResponse(req, 400, { ok: false, code: 'invalid_password', message: validation.error });
      }
    }

    let profile = await loadOrCreateProfile(service, actingUser, mailboxOwnerEmail);
    const address = String(
      profile.mailbox_address || mailboxAddress(String(profile.mailbox_localpart || '')) || '',
    ).toLowerCase();

    const config = getOvhConfig();
    if (!config.applicationKey || !config.applicationSecret || !config.consumerKey) {
      const message =
        'OVH aún no está configurado en el servidor (faltan OVH_APPLICATION_KEY, OVH_APPLICATION_SECRET u OVH_CONSUMER_KEY).';
      profile = await updateProfile(service, actingUser.id, {
        mailbox_status: 'error',
        last_error: message,
      }).catch(() => profile);
      return jsonResponse(req, 200, { ok: false, code: 'ovh_not_configured', message, profile });
    }

    let platformId = '';
    try {
      platformId = await resolvePlatformId(config, profile);
    } catch (platformError: any) {
      const message = sanitizeErrorMessage(platformError);
      profile = await updateProfile(service, actingUser.id, {
        mailbox_status: 'error',
        ovh_platform_id: platformId || profile.ovh_platform_id || null,
        last_error: message,
      }).catch(() => profile);
      return jsonResponse(req, 200, {
        ok: false,
        code: platformError?.code || 'ovh_error',
        message,
        profile,
      });
    }

    if (action === 'sync_status') {
      const existing = await findOvhAccount(config, platformId, address);
      if (existing) {
        profile = await markReady(service, actingUser, profile, platformId, existing, '');
        return jsonResponse(req, 200, {
          ok: true,
          code: 'already_ready',
          message: 'Tu buzón @miha.es está activo.',
          profile,
        });
      }
      return jsonResponse(req, 200, {
        ok: true,
        code: 'not_created_yet',
        message: 'El buzón aún no aparece creado en OVH.',
        profile,
      });
    }

    if (action === 'reset_password') {
      let account = await findOvhAccount(config, platformId, address);
      if (!account && profile.ovh_account_id) {
        account = { id: profile.ovh_account_id, currentState: { email: address } };
      }
      if (!account) {
        return jsonResponse(req, 200, {
          ok: false,
          code: 'mailbox_not_ready',
          message: 'Tu buzón aún no está activo en OVH. Actívalo primero y luego cambia la contraseña.',
          profile,
        });
      }
      const readyProfile = profile.mailbox_status === 'ready'
        ? profile
        : await markReady(service, actingUser, profile, platformId, account, '');
      await ovhRequest(
        config,
        'PUT',
        `/zimbra/platform/${encodeURIComponent(platformId)}/account/${encodeURIComponent(accountIdOf(account))}`,
        { targetSpec: { password: mailboxPassword } },
      );
      profile = await updateProfile(service, actingUser.id, { last_error: null });
      return jsonResponse(req, 200, {
        ok: true,
        code: 'password_reset',
        message: 'Contraseña del buzón actualizada en OVH.',
        profile: profile || readyProfile,
      });
    }

    // action === 'activate' (por defecto): idempotente si ya existe en OVH.
    const existing = await findOvhAccount(config, platformId, address);
    if (existing) {
      profile = await markReady(service, actingUser, profile, platformId, existing, '');
      return jsonResponse(req, 200, {
        ok: true,
        code: 'already_ready',
        message: 'Tu buzón @miha.es ya está activo.',
        profile,
      });
    }

    const slots = listFromResponse(
      await ovhRequest(config, 'GET', `/zimbra/platform/${encodeURIComponent(platformId)}/slot`),
    );
    const freeSlots = slots.filter((slot) => !slotEmail(slot));
    const selectedSlot =
      freeSlots.find((slot) => !slotOffer(slot) || slotOffer(slot) === config.offer) || freeSlots[0] || null;

    if (!selectedSlot?.id) {
      const message =
        'No hay ningún slot Zimbra libre en OVH. El slot gratuito incluido con miha.es es el buzón personal de Miha: si está ocupado por otra cuenta antigua, hay que liberarlo/asignarlo a Miha (o añadir un slot Starter/Pro) y volver a intentarlo.';
      profile = await updateProfile(service, actingUser.id, {
        mailbox_status: 'no_slots',
        ovh_platform_id: platformId,
        last_error: message,
      });
      return jsonResponse(req, 200, { ok: false, code: 'no_slots', message, profile });
    }

    const slotId = String(selectedSlot.id);
    const offer = slotOffer(selectedSlot) || config.offer;
    profile = await updateProfile(service, actingUser.id, {
      mailbox_status: 'provisioning',
      ovh_platform_id: platformId,
      ovh_slot_id: slotId,
      last_error: null,
    });

    const displayName = displayNameOf(actingUser, profile) || address;
    const { firstName, lastName } = splitDisplayName(displayName, address);

    let createResponse: any = null;
    try {
      createResponse = await ovhRequest(config, 'POST', `/zimbra/platform/${encodeURIComponent(platformId)}/account`, {
        targetSpec: {
          email: address,
          offer,
          slotId,
          password: mailboxPassword,
          contactInformation: { city: '', company: '', country: '', phoneNumber: '' },
          displayName,
          firstName,
          lastName,
        },
      });
    } catch (createError: any) {
      const detail = sanitizeErrorMessage(createError);
      profile = await updateProfile(service, actingUser.id, {
        mailbox_status: 'error',
        last_error: detail,
      }).catch(() => profile);
      return jsonResponse(req, 200, {
        ok: false,
        code: 'ovh_error',
        message: 'OVH no pudo crear el buzón. Detalle: ' + detail,
        profile,
      });
    }

    // La creación puede ser inmediata o una tarea: se busca la cuenta
    // recién creada antes de darla por activa.
    let createdAccount: AnyRecord | null = null;
    for (let attempt = 0; attempt < 4 && !createdAccount; attempt += 1) {
      createdAccount = await findOvhAccount(config, platformId, address).catch(() => null);
      if (!createdAccount && attempt < 3) await sleep(1000);
    }

    if (createdAccount) {
      profile = await markReady(service, actingUser, profile, platformId, createdAccount, slotId);
      return jsonResponse(req, 200, {
        ok: true,
        code: 'created',
        message: 'Tu buzón @miha.es está activo. Ya puedes entrar en el webmail de OVH.',
        profile,
      });
    }

    const possibleAccountId = String(
      createResponse?.currentState?.id || createResponse?.id || createResponse?.targetId || '',
    );
    profile = await updateProfile(service, actingUser.id, {
      mailbox_status: 'provisioning',
      ovh_account_id: possibleAccountId || profile.ovh_account_id || null,
      last_error: null,
    });
    return jsonResponse(req, 200, {
      ok: true,
      code: 'provisioning',
      message: 'OVH está creando tu buzón. En unos segundos pulsa «Comprobar estado».',
      profile,
    });
  } catch (error: any) {
    if (error?.code === 'setup_missing') {
      const localPart = actingUser ? deriveMailboxLocalPart(actingUser, mailboxOwnerEmail) : 'miha';
      return jsonResponse(req, 200, {
        ok: false,
        code: 'setup_missing',
        message: sanitizeErrorMessage(error),
        profile: {
          user_id: actingUser?.id || '',
          mailbox_localpart: localPart,
          mailbox_address: mailboxAddress(localPart),
          mailbox_status: 'pending_activation',
        },
      });
    }
    console.error('provision-mailbox:', sanitizeErrorMessage(error));
    return jsonResponse(req, 500, {
      ok: false,
      code: 'server_error',
      message: 'Error inesperado al activar el correo. Inténtalo de nuevo en unos minutos.',
    });
  }
});
