// Identidad del modo demo (sin Supabase): un id estable por navegador.
//
// Antes el id era 'mock-user-' + Date.now() en cada login, pero los datos se
// guardan como events_<userId>, diary_<userId>, … así que cada login demo
// abandonaba los datos locales anteriores. Ahora el id se genera una vez y
// vive en localStorage hasta que se reinician los datos demo.

export const MOCK_USER_ID_KEY = 'miha:mock-user-id';

function resolveStorage(storage) {
  if (storage) return storage;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function randomIdPart() {
  try {
    if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  } catch {
    /* WebCrypto no disponible: caer al marcador temporal + aleatorio */
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function getOrCreateDemoUserId(storage) {
  const s = resolveStorage(storage);
  if (!s) return `mock-user-${randomIdPart()}`;
  try {
    const existing = s.getItem(MOCK_USER_ID_KEY);
    if (existing) return existing;
    const id = `mock-user-${randomIdPart()}`;
    s.setItem(MOCK_USER_ID_KEY, id);
    return id;
  } catch {
    return `mock-user-${randomIdPart()}`;
  }
}

export function createPersistentMockUser(email, displayName = '', storage) {
  const cleanName = displayName?.trim() || '';
  return {
    id: getOrCreateDemoUserId(storage),
    email,
    user_metadata: {
      username: cleanName || email.split('@')[0],
      full_name: cleanName || email.split('@')[0],
      avatar_url: null,
    },
    app_metadata: {},
    created_at: new Date().toISOString(),
  };
}

function storageKeys(s) {
  const keys = [];
  try {
    if (typeof s.length === 'number' && typeof s.key === 'function') {
      for (let i = 0; i < s.length; i++) {
        const k = s.key(i);
        if (k) keys.push(k);
      }
      return keys;
    }
  } catch {
    /* caer a Object.keys */
  }
  return Object.keys(s);
}

// Borra la sesión demo y todos los datos locales asociados al id actual
// (claves con sufijo `_<userId>`: events_, diary_, habits_, etc.).
export function clearDemoLocalData(storage) {
  const s = resolveStorage(storage);
  if (!s) return;
  let currentId = null;
  try {
    currentId = s.getItem(MOCK_USER_ID_KEY);
  } catch {
    /* sin id legible solo se borran las claves de sesión */
  }
  for (const key of storageKeys(s)) {
    const isSessionKey = key === 'mockUser' || key === 'mockSession' || key === MOCK_USER_ID_KEY;
    // Datos del usuario demo: claves events_<id>, diary_<id>… y la bandera
    // de seed `miha:seeded:<id>` (ver hooks/useSeedData.js).
    const isUserDataKey = currentId && (key.endsWith(`_${currentId}`) || key.includes(currentId));
    if (isSessionKey || isUserDataKey) {
      try {
        s.removeItem(key);
      } catch {
        /* ignorar claves no borrables */
      }
    }
  }
}
