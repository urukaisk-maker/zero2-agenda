// Lectura/escritura segura de localStorage: un JSON corrupto (edición manual,
// schema viejo, cuota llena) nunca debe tumbar la aplicación.

export function safeParse(raw, fallback = null) {
  if (raw == null) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return parsed === null && fallback !== null ? fallback : parsed;
  } catch {
    return fallback;
  }
}

export function readLS(key, fallback = null) {
  try {
    return safeParse(localStorage.getItem(key), fallback);
  } catch {
    // localStorage inaccesible (modo privado, cookies bloqueadas)
    return fallback;
  }
}

export function writeLS(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function removeLS(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    /* noop */
  }
}
