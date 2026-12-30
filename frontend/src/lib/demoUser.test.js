import { describe, it, expect } from 'vitest';
import {
  MOCK_USER_ID_KEY,
  getOrCreateDemoUserId,
  createPersistentMockUser,
  clearDemoLocalData,
} from './demoUser';

function fakeStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
    _map: m,
  };
}

describe('demoUser (identidad demo persistente)', () => {
  it('dos "login" demo consecutivos devuelven el mismo id', () => {
    const s = fakeStorage();
    const a = createPersistentMockUser('miha@test.es', 'Miha', s);
    const b = createPersistentMockUser('miha@test.es', 'Miha', s);
    expect(a.id).toBe(b.id);
    expect(a.id.startsWith('mock-user-')).toBe(true);
    expect(s.getItem(MOCK_USER_ID_KEY)).toBe(a.id);
    expect(a.user_metadata.miha_mailbox_localpart).toBe('miha');
  });

  it('getOrCreateDemoUserId reutiliza el id ya guardado', () => {
    const s = fakeStorage({ [MOCK_USER_ID_KEY]: 'mock-user-fijo' });
    expect(getOrCreateDemoUserId(s)).toBe('mock-user-fijo');
  });

  it('clearDemoLocalData borra sesión y datos del usuario, pero no otras claves', () => {
    const s = fakeStorage({
      [MOCK_USER_ID_KEY]: 'mock-user-1',
      mockUser: '{}',
      mockSession: '{}',
      'events_mock-user-1': '[]',
      'diary_mock-user-1': '[]',
      'miha:seeded:mock-user-1': '1',
      theme: 'agenda-miha',
      'events_de-otro-usuario': '[]',
    });
    clearDemoLocalData(s);
    expect(s.getItem(MOCK_USER_ID_KEY)).toBeNull();
    expect(s.getItem('mockUser')).toBeNull();
    expect(s.getItem('events_mock-user-1')).toBeNull();
    expect(s.getItem('diary_mock-user-1')).toBeNull();
    expect(s.getItem('miha:seeded:mock-user-1')).toBeNull();
    expect(s.getItem('theme')).toBe('agenda-miha');
    expect(s.getItem('events_de-otro-usuario')).toBe('[]');
    // Y el siguiente login estrena id nuevo
    const fresh = createPersistentMockUser('miha@test.es', 'Miha', s);
    expect(fresh.id).not.toBe('mock-user-1');
  });
});
