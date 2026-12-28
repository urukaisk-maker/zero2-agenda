// Bloqueo VISUAL local (Opción A de la Tarea 1.4).
//
// Esto NO es seguridad real: solo oculta la pantalla en este navegador.
// Los datos siguen en Supabase/localStorage y quien tenga acceso al
// navegador puede leerlos. No hay ningún PIN compartido hardcodeado en el
// bundle: la usuaria fija su PIN (4 dígitos) la primera vez que bloquea y
// solo se guarda un hash en su propio localStorage.
//
// TODO (Opción B, futura): bloqueo en servidor con lock_pin_hash (bcrypt) +
// RLS/RPC `unlock_*` para que las filas bloqueadas no se puedan leer sin PIN.

export const DIARY_PIN_KEY = 'miha:diary-pin-hash';
export const FINANCE_PIN_KEY = 'miha:finance-pin-hash';

// cyrb53 con sal: suficiente para un bloqueo visual local (no es bcrypt ni
// pretende serlo; ver nota superior). Determinista y testeable sin WebCrypto.
export function hashPin(pin) {
  const str = `miha-visual-lock:${String(pin ?? '')}`;
  let h1 = 0xdeadbeef ^ 0x41c6ce57;
  let h2 = 0x41c6ce57 ^ 0xdeadbeef;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

function resolveStorage(storage) {
  if (storage) return storage;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function getStoredPinHash(key, storage) {
  const s = resolveStorage(storage);
  if (!s) return null;
  try {
    return s.getItem(key) || null;
  } catch {
    return null;
  }
}

export function hasPinConfigured(key, storage) {
  return Boolean(getStoredPinHash(key, storage));
}

export function savePinHash(key, pin, storage) {
  const s = resolveStorage(storage);
  const hash = hashPin(pin);
  if (s) {
    try {
      s.setItem(key, hash);
    } catch {
      /* almacenamiento no disponible: el bloqueo simplemente no persiste */
    }
  }
  return hash;
}

export function verifyPin(pin, storedHash) {
  if (!storedHash) return false;
  return hashPin(pin) === storedHash;
}
