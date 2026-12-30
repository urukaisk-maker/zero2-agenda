// Buzón @miha.es PERSONAL de Miha Casimiro Marín.
//
// No es un buzón por registro: es la única dirección de correo del dominio
// y solo la cuenta de Miha puede reservarla/activarla. La creación real
// del buzón en OVHcloud la hace una Edge Function con las claves de OVH
// en variables de entorno del servidor; el navegador nunca recibe esas
// claves ni guarda la contraseña del buzón.

export const MAILBOX_DOMAIN = 'miha.es';
export const OVH_WEBMAIL_URL = 'https://www.ovhcloud.com/es/mail/';

// Titular único del buzón.
export const MAILBOX_OWNER_NAME = 'Miha Casimiro Marín';
export const MAILBOX_OWNER_LOCAL_PART = 'miha';
export const MAILBOX_OWNER_ADDRESS = 'miha@miha.es';

export const MAILBOX_STATUS = {
  PENDING: 'pending_activation',
  PROVISIONING: 'provisioning',
  READY: 'ready',
  NO_SLOTS: 'no_slots',
  ERROR: 'error',
  DEMO: 'demo',
  RESTRICTED: 'restricted',
};

const MAILBOX_STATUS_LABELS = {
  pending_activation: '⏳ Pendiente de activar',
  provisioning: '🔄 Creando el buzón en OVH…',
  ready: '✅ Buzón activo',
  no_slots: '⚠️ Sin slot libre en OVH',
  error: '⚠️ Revisar la activación',
  demo: '🧪 Modo demo (sin OVH real)',
  restricted: '🔒 Solo para Miha Casimiro Marín',
};

// Nombre de persona normalizado para comparar titulares sin acentos.
export function normalizePersonName(value = '') {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('es')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const MAILBOX_OWNER_NAMES = new Set(['miha', 'miha casimiro', 'miha casimiro marin']);

// ¿Es esta cuenta la de Miha Casimiro Marín (la única que puede usar el buzón)?
// Si se pasa ownerEmail (solo debe venir del servidor, p. ej. el secret
// MIHA_MAILBOX_OWNER_EMAIL), manda ese correo exacto de la cuenta. Sin él,
// en el navegador se reconoce por el nombre elegido en el registro
// («Miha Casimiro Marín») o por la propia dirección miha@miha.es.
export function isMihaMailboxOwner(user, ownerEmail = '') {
  if (!user || typeof user !== 'object') return false;
  const email = String(user.email || '').trim().toLocaleLowerCase('es');
  const configuredOwnerEmail = String(ownerEmail || '').trim().toLocaleLowerCase('es');
  if (configuredOwnerEmail) return email === configuredOwnerEmail;
  if (email === MAILBOX_OWNER_ADDRESS) return true;
  const metadata = user.user_metadata || {};
  return [metadata.full_name, metadata.username, user.name].some((name) =>
    MAILBOX_OWNER_NAMES.has(normalizePersonName(name)),
  );
}

export function getMailboxStatusLabel(status) {
  return MAILBOX_STATUS_LABELS[status] || MAILBOX_STATUS_LABELS.pending_activation;
}

const SEPARATOR_RUN = /[.+\-_]{2,}/g;
const EDGE_SEPARATORS = /^[.+_-]+|[.+_-]+$/g;

function withoutSeparators(value) {
  return value.replace(/[.+\-_]+/g, '');
}

// Normaliza un nombre a la parte local válida de un buzón OVH (Zimbra):
// minúsculas, sin acentos, 2-32 caracteres, separadores . + - _ no
// repetidos y terminación alfanumérica.
export function normalizeMailboxLocalPart(value = '') {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('es')
    .replace(/&/g, ' y ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9.+_-]+/g, '.')
    .replace(SEPARATOR_RUN, '.')
    .replace(EDGE_SEPARATORS, '')
    .slice(0, 32)
    .replace(/[.+\-_]+$/g, '');
}

function invalid(error) {
  return { valid: false, error };
}

// Valida una parte local ya normalizada (ver normalizeMailboxLocalPart).
export function validateMailboxLocalPart(value = '') {
  const local = String(value ?? '');
  if (!local) return invalid('Escribe la parte antes de la @.');
  if (local.length < 2) return invalid('Debe tener al menos 2 caracteres.');
  if (local.length > 32) return invalid('Debe tener como máximo 32 caracteres.');
  if (!/^[a-z0-9.+_-]+$/.test(local)) {
    return invalid('Usa solo minúsculas, números y los separadores . + - _ (sin acentos).');
  }
  if (/[.+\-_]{2,}/.test(local)) {
    return invalid('No se pueden repetir separadores (. + - _) seguidos.');
  }
  if (!/[a-z0-9]$/.test(local)) {
    return invalid('Debe terminar en una letra o un número.');
  }
  return { valid: true, error: '' };
}

function firstValidLocalPart(candidates) {
  for (const candidate of candidates) {
    const normalized = normalizeMailboxLocalPart(candidate);
    if (withoutSeparators(normalized).length >= 2) return normalized;
  }
  return '';
}

// Parte local del buzón. Para Miha es siempre su dirección personal
// miha@miha.es (salvo una parte ya guardada en su perfil). Para el resto
// solo se usa con fines de vista previa: no pueden reservar ni activar.
export function deriveMailboxLocalPart(user, ownerEmail = '') {
  if (!user) return '';
  if (typeof user === 'string') return normalizeMailboxLocalPart(user);

  const metadata = user.user_metadata || {};
  if (isMihaMailboxOwner(user, ownerEmail)) {
    const saved = normalizeMailboxLocalPart(metadata.miha_mailbox_localpart || metadata.mailbox_localpart);
    return withoutSeparators(saved).length >= 2 ? saved : MAILBOX_OWNER_LOCAL_PART;
  }
  const fromProfile = firstValidLocalPart([
    metadata.miha_mailbox_localpart,
    metadata.mailbox_localpart,
    user.miha_mailbox_localpart,
    metadata.username,
    metadata.full_name,
    user.name,
    String(user.email || '').split('@')[0],
  ]);
  if (fromProfile) return fromProfile;

  const fromId = normalizeMailboxLocalPart(user.id);
  return withoutSeparators(fromId).length >= 2 ? fromId : 'miha.user';
}

// Dirección completa si la parte local es válida; '' en caso contrario.
export function mailboxAddress(localPart) {
  const normalized = normalizeMailboxLocalPart(localPart);
  return validateMailboxLocalPart(normalized).valid
    ? `${normalized}@${MAILBOX_DOMAIN}`
    : '';
}

// Candidatos únicos a partir de una base: base, base2, base3…
// (recortando la base para que nunca superen los 32 caracteres de OVH).
// La unicidad real la garantiza la restricción UNIQUE de la tabla
// profiles; esto solo genera el orden de intentos ante colisiones.
export function buildMailboxLocalPartCandidates(baseLocalPart, count = 20) {
  const base = normalizeMailboxLocalPart(baseLocalPart);
  if (!base) return [];
  const attempts = Math.max(1, Math.min(100, Number(count) || 0));
  const candidates = [];
  for (let i = 0; i < attempts; i += 1) {
    const suffix = i === 0 ? '' : String(i + 1);
    const head = base.slice(0, 32 - suffix.length).replace(/[.+\-_]+$/g, '');
    const candidate = `${head}${suffix}`;
    if (withoutSeparators(candidate).length >= 2 && !candidates.includes(candidate)) {
      candidates.push(candidate);
    }
  }
  return candidates;
}

// Contraseña del buzón (distinta de la contraseña de la Agenda):
// requisitos OVH/Zimbra para cuentas nuevas.
export function validateMailboxPassword(password = '') {
  const value = String(password ?? '');
  if (value.length < 10) return invalid('Debe tener al menos 10 caracteres.');
  if (value.length > 64) return invalid('Debe tener como máximo 64 caracteres.');
  if (/[^\x21-\x7E]/.test(value)) {
    return invalid('Sin espacios, acentos ni caracteres especiales raros.');
  }
  if (!/[A-Z]/.test(value)) return invalid('Añade al menos una mayúscula.');
  if (!/[a-z]/.test(value)) return invalid('Añade al menos una minúscula.');
  if (!/\d/.test(value)) return invalid('Añade al menos un número.');
  if (!/[^A-Za-z0-9]/.test(value)) return invalid('Añade al menos un carácter especial.');
  return { valid: true, error: '' };
}

export function getMailboxStorageKey(userId) {
  return userId ? `mihaMailbox:${userId}` : '';
}
