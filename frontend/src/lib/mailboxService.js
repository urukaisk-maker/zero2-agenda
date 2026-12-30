// Servicio del buzón personal @miha.es de Miha Casimiro Marín.
//
// - Es un buzón ÚNICO para Miha: ninguna otra cuenta puede reservarlo ni
//   activarlo (la Edge Function lo comprueba además en el servidor).
// - El navegador solo LEE su fila en `profiles` (RLS); las filas las crea
//   únicamente la Edge Function `provision-mailbox` con service_role.
// - La creación real en OVHcloud también la hace esa Edge Function (las
//   claves de OVH viven solo en el servidor).
// - La contraseña del buzón NUNCA se guarda aquí ni en localStorage: se
//   envía una sola vez a la Edge Function al activar/cambiar la cuenta.
// - Sin Supabase (modo demo) solo se guarda una dirección prevista en
//   localStorage; no se crea ningún buzón real.

import { supabase } from './supabase';
import logger from './logger';
import {
  MAILBOX_DOMAIN,
  MAILBOX_OWNER_NAME,
  MAILBOX_STATUS,
  deriveMailboxLocalPart,
  getMailboxStorageKey,
  isMihaMailboxOwner,
  mailboxAddress,
  validateMailboxPassword,
} from './mihaMailbox';

const PROFILE_COLUMNS =
  'user_id, display_name, mailbox_localpart, mailbox_address, mailbox_status, ovh_account_id, ovh_platform_id, ovh_slot_id, last_error, created_at, updated_at';

export function isDemoMailboxUser(user) {
  return !supabase || String(user?.id || '').startsWith('mock-user-');
}

function displayNameOf(user) {
  const metadata = user?.user_metadata || {};
  return (
    metadata.full_name ||
    metadata.username ||
    metadata.miha_mailbox_localpart ||
    String(user?.email || '').split('@')[0] ||
    ''
  );
}

function normalizeProfile(row, user, fallbackStatus) {
  const localPart = row?.mailbox_localpart || deriveMailboxLocalPart(user);
  const address = row?.mailbox_address || mailboxAddress(localPart);
  return {
    user_id: user?.id || row?.user_id || '',
    display_name: row?.display_name || displayNameOf(user),
    mailbox_localpart: localPart,
    mailbox_address: address,
    mailbox_status: row?.mailbox_status || fallbackStatus,
    ovh_account_id: row?.ovh_account_id || '',
    ovh_platform_id: row?.ovh_platform_id || '',
    ovh_slot_id: row?.ovh_slot_id || '',
    last_error: row?.last_error || '',
    created_at: row?.created_at || '',
    updated_at: row?.updated_at || '',
  };
}

function fallbackProfile(user) {
  const status = isDemoMailboxUser(user) ? MAILBOX_STATUS.DEMO : MAILBOX_STATUS.PENDING;
  return normalizeProfile(null, user, status);
}

function readDemoProfile(user) {
  const key = getMailboxStorageKey(user?.id);
  if (!key) return null;
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    return normalizeProfile(JSON.parse(raw), user, MAILBOX_STATUS.DEMO);
  } catch {
    return null;
  }
}

function writeDemoProfile(user, profile) {
  const key = getMailboxStorageKey(user?.id);
  if (!key) return;
  try {
    localStorage.setItem(key, JSON.stringify(profile));
  } catch {
    /* almacenamiento no disponible: la dirección se sigue derivando */
  }
}

function isMissingProfilesTable(error) {
  const text = `${error?.code || ''} ${error?.message || ''}`;
  return /42P01|PGRST205|profiles|schema cache|does not exist/i.test(text);
}

function restrictedResult() {
  return { profile: null, source: 'restricted', setupMissing: false, restricted: true };
}

// Carga el buzón personal de Miha si la sesión es suya.
// Devuelve { profile, source, setupMissing, restricted, provisioningWarning }.
// - Si ya hay fila en `profiles` para esta cuenta, se muestra tal cual.
// - Si no la hay y la cuenta no es la de Miha Casimiro Marín, el correo
//   está restringido (no se muestra dirección ni formulario).
// - Si es Miha y aún no hay fila, se intenta sincronizar con la Edge
//   Function (syncWithServer): si está desplegada crea la fila y reconcilia
//   el estado con OVH; si no, se muestra su dirección prevista y el aviso
//   correspondiente (provisioningWarning) en vez de fallar en silencio.
export async function loadMyMailbox(user, { syncWithServer = true } = {}) {
  if (!user) return { profile: null, source: 'fallback', setupMissing: false, restricted: false };

  if (isDemoMailboxUser(user)) {
    if (!isMihaMailboxOwner(user)) return restrictedResult();
    const stored = readDemoProfile(user);
    const profile = stored || fallbackProfile(user);
    if (!stored) writeDemoProfile(user, profile);
    return {
      profile: normalizeProfile(profile, user, MAILBOX_STATUS.DEMO),
      source: 'demo',
      setupMissing: false,
      restricted: false,
    };
  }

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_COLUMNS)
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      if (isMissingProfilesTable(error)) {
        logger.warn('[miha] Tabla profiles no encontrada: ejecuta la sección de correo de seed-schema.sql.');
        return {
          profile: isMihaMailboxOwner(user) ? fallbackProfile(user) : null,
          source: 'fallback',
          setupMissing: true,
          restricted: !isMihaMailboxOwner(user),
        };
      }
      logger.warn('[miha] No se pudo cargar el buzón de Miha:', error.message || error);
      return {
        profile: isMihaMailboxOwner(user) ? fallbackProfile(user) : null,
        source: 'fallback',
        setupMissing: false,
        restricted: !isMihaMailboxOwner(user),
      };
    }

    if (data) {
      return {
        profile: normalizeProfile(data, user, MAILBOX_STATUS.PENDING),
        source: 'supabase',
        setupMissing: false,
        restricted: false,
      };
    }

    if (!isMihaMailboxOwner(user)) return restrictedResult();
    if (syncWithServer) {
      const synced = await invokeProvisionMailbox(user, { action: 'sync_status' });
      if (synced.profile) {
        return {
          profile: synced.profile,
          source: 'supabase',
          setupMissing: synced.code === 'setup_missing',
          restricted: false,
          provisioningWarning:
            synced.code === 'setup_missing' ? { code: synced.code, message: synced.message } : null,
        };
      }
      return {
        profile: fallbackProfile(user),
        source: 'supabase',
        setupMissing: false,
        restricted: false,
        provisioningWarning: { code: synced.code, message: synced.message },
      };
    }
    return { profile: fallbackProfile(user), source: 'supabase', setupMissing: false, restricted: false };
  } catch (error) {
    logger.warn('[miha] Error cargando el buzón de Miha:', error?.message || error);
    return {
      profile: isMihaMailboxOwner(user) ? fallbackProfile(user) : null,
      source: 'fallback',
      setupMissing: false,
      restricted: !isMihaMailboxOwner(user),
    };
  }
}

// Comprueba el buzón de Miha tras el registro/login (solo actúa si la
// cuenta es suya). Nunca lanza: la página Correo lo reintentará al entrar.
export async function ensureMailboxProfile(user) {
  try {
    const { profile } = await loadMyMailbox(user);
    return profile;
  } catch (error) {
    logger.warn('[miha] ensureMailboxProfile:', error?.message || error);
    return user ? fallbackProfile(user) : null;
  }
}

async function invokeProvisionMailbox(user, body) {
  if (isDemoMailboxUser(user)) {
    return {
      success: false,
      code: 'demo_mode',
      message: `Estás en modo demo: aquí no se crea ningún buzón real en OVH. Con Supabase configurado podrás activar el buzón personal de ${MAILBOX_OWNER_NAME} (@miha.es).`,
      profile: readDemoProfile(user) || fallbackProfile(user),
    };
  }

  const { data, error } = await supabase.functions.invoke('provision-mailbox', { body });

  if (error) {
    let code = 'function_error';
    let message = error.message || 'No se pudo contactar con el servicio de correo.';
    try {
      const context = error.context;
      if (context?.json) {
        const payload = await context.json();
        if (payload?.code) code = payload.code;
        if (payload?.message) message = payload.message;
      }
    } catch {
      /* el cuerpo de error no era JSON: se usa el mensaje genérico */
    }
    if (/404|not found|Failed to fetch|functions/i.test(message) && code === 'function_error') {
      code = 'function_not_deployed';
      message =
        'El servicio de activación de correo aún no está desplegado en Supabase (Edge Function provision-mailbox).';
    }
    logger.warn('[miha] provision-mailbox:', code, message);
    return { success: false, code, message, profile: null };
  }

  return {
    success: data?.ok !== false,
    code: data?.code || (data?.ok === false ? 'provision_failed' : 'ok'),
    message: data?.message || '',
    profile: data?.profile ? normalizeProfile(data.profile, user, MAILBOX_STATUS.PENDING) : null,
  };
}

// Activa el buzón en OVH. La contraseña se usa en esta única petición y
// no se almacena en la Agenda.
export async function activateMailbox(user, mailboxPassword) {
  const validation = validateMailboxPassword(mailboxPassword);
  if (!validation.valid) {
    return { success: false, code: 'invalid_password', message: validation.error, profile: null };
  }
  return invokeProvisionMailbox(user, { action: 'activate', mailboxPassword });
}

// Cambia la contraseña de un buzón ya activo (misma Edge Function).
export async function resetMailboxPassword(user, mailboxPassword) {
  const validation = validateMailboxPassword(mailboxPassword);
  if (!validation.valid) {
    return { success: false, code: 'invalid_password', message: validation.error, profile: null };
  }
  return invokeProvisionMailbox(user, { action: 'reset_password', mailboxPassword });
}

// Pregunta a OVH (vía Edge Function) si el buzón ya existe y sincroniza el estado.
export async function syncMailboxStatus(user) {
  if (isDemoMailboxUser(user)) return loadMyMailbox(user);
  const result = await invokeProvisionMailbox(user, { action: 'sync_status' });
  if (result.profile) {
    return {
      profile: result.profile,
      source: 'supabase',
      setupMissing: result.code === 'setup_missing',
      restricted: false,
      provisioningWarning: result.code === 'setup_missing' ? { code: result.code, message: result.message } : null,
    };
  }
  const loaded = await loadMyMailbox(user, { syncWithServer: false });
  return {
    ...loaded,
    provisioningWarning: loaded.provisioningWarning || { code: result.code, message: result.message },
  };
}

export { MAILBOX_DOMAIN };
