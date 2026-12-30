// Lógica de buzón @miha.es compartida por las Edge Functions (Deno).
// Espejo de frontend/src/lib/mihaMailbox.js: misma normalización y reglas
// OVH/Zimbra. Sin dependencias del navegador.

export const MAILBOX_DOMAIN = 'miha.es';

// Titular único del buzón: es PERSONAL de Miha Casimiro Marín, no por registro.
export const MAILBOX_OWNER_NAME = 'Miha Casimiro Marín';
export const MAILBOX_OWNER_LOCAL_PART = 'miha';
export const MAILBOX_OWNER_ADDRESS = 'miha@miha.es';

const SEPARATOR_RUN = /[.+\-_]{2,}/g;
const EDGE_SEPARATORS = /^[.+_-]+|[.+_-]+$/g;

function withoutSeparators(value: string): string {
  return value.replace(/[.+\\-_]+/g, '');
}

export function normalizeMailboxLocalPart(value = ''): string {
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
    .replace(/[.+\\-_]+$/g, '');
}

export function validateMailboxLocalPart(value = ''): { valid: boolean; error: string } {
  const local = String(value ?? '');
  if (!local) return { valid: false, error: 'Escribe la parte antes de la @.' };
  if (local.length < 2) return { valid: false, error: 'Debe tener al menos 2 caracteres.' };
  if (local.length > 32) return { valid: false, error: 'Debe tener como máximo 32 caracteres.' };
  if (!/^[a-z0-9.+_-]+$/.test(local)) {
    return { valid: false, error: 'Usa solo minúsculas, números y los separadores . + - _ (sin acentos).' };
  }
  if (/[.+\-_]{2,}/.test(local)) {
    return { valid: false, error: 'No se pueden repetir separadores (. + - _) seguidos.' };
  }
  if (!/[a-z0-9]$/.test(local)) {
    return { valid: false, error: 'Debe terminar en una letra o un número.' };
  }
  return { valid: true, error: '' };
}

function firstValidLocalPart(candidates: Array<unknown>): string {
  for (const candidate of candidates) {
    const normalized = normalizeMailboxLocalPart(String(candidate ?? ''));
    if (withoutSeparators(normalized).length >= 2) return normalized;
  }
  return '';
}

export function normalizePersonName(value = ''): string {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLocaleLowerCase('es')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

const MAILBOX_OWNER_NAMES = new Set(['miha', 'miha casimiro', 'miha casimiro marin']);

// Solo la cuenta de Miha Casimiro Marín puede usar el buzón. Si el servidor
// define MIHA_MAILBOX_OWNER_EMAIL, manda ese correo exacto de la cuenta.
export function isMihaMailboxOwner(user: any, ownerEmail = ''): boolean {
  if (!user || typeof user !== 'object') return false;
  const email = String(user.email || '').trim().toLocaleLowerCase('es');
  const configuredOwnerEmail = String(ownerEmail || '').trim().toLocaleLowerCase('es');
  if (configuredOwnerEmail) return email === configuredOwnerEmail;
  if (email === MAILBOX_OWNER_ADDRESS) return true;
  const metadata = user.user_metadata || {};
  return [metadata.full_name, metadata.username, user.name].some((name: unknown) =>
    MAILBOX_OWNER_NAMES.has(normalizePersonName(String(name ?? ''))),
  );
}

// usuario: forma de auth.users de Supabase ({ id, email, user_metadata }).
export function deriveMailboxLocalPart(user: any, ownerEmail = ''): string {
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
  const fromId = normalizeMailboxLocalPart(String(user.id || ''));
  return withoutSeparators(fromId).length >= 2 ? fromId : 'miha.user';
}

export function mailboxAddress(localPart: string): string {
  const normalized = normalizeMailboxLocalPart(localPart);
  return validateMailboxLocalPart(normalized).valid ? `${normalized}@${MAILBOX_DOMAIN}` : '';
}

export function validateMailboxPassword(password = ''): { valid: boolean; error: string } {
  const value = String(password ?? '');
  if (value.length < 10) return { valid: false, error: 'Debe tener al menos 10 caracteres.' };
  if (value.length > 64) return { valid: false, error: 'Debe tener como máximo 64 caracteres.' };
  if (/[^\\x21-\\x7E]/.test(value)) {
    return { valid: false, error: 'Sin espacios, acentos ni caracteres especiales raros.' };
  }
  if (!/[A-Z]/.test(value)) return { valid: false, error: 'Añade al menos una mayúscula.' };
  if (!/[a-z]/.test(value)) return { valid: false, error: 'Añade al menos una minúscula.' };
  if (!/\\d/.test(value)) return { valid: false, error: 'Añade al menos un número.' };
  if (!/[^A-Za-z0-9]/.test(value)) return { valid: false, error: 'Añade al menos un carácter especial.' };
  return { valid: true, error: '' };
}

export function buildMailboxLocalPartCandidates(baseLocalPart: string, count = 25): string[] {
  const base = normalizeMailboxLocalPart(baseLocalPart);
  if (!base) return [];
  const attempts = Math.max(1, Math.min(100, Number(count) || 0));
  const candidates: string[] = [];
  for (let i = 0; i < attempts; i += 1) {
    const suffix = i === 0 ? '' : String(i + 1);
    const head = base.slice(0, 32 - suffix.length).replace(/[.+\\-_]+$/g, '');
    const candidate = `${head}${suffix}`;
    if (withoutSeparators(candidate).length >= 2 && !candidates.includes(candidate)) {
      candidates.push(candidate);
    }
  }
  return candidates;
}
