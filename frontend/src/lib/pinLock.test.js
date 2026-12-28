import { describe, it, expect } from 'vitest';
import {
  hashPin,
  verifyPin,
  hasPinConfigured,
  savePinHash,
  getStoredPinHash,
  DIARY_PIN_KEY,
} from './pinLock';

function fakeStorage() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
  };
}

describe('pinLock (bloqueo visual local)', () => {
  it('hashPin es determinista y distinto para PINs distintos', () => {
    expect(hashPin('1234')).toBe(hashPin('1234'));
    expect(hashPin('1234')).not.toBe(hashPin('4321'));
    // Nunca devuelve el PIN en claro
    expect(hashPin('1234')).not.toContain('1234');
  });

  it('sin PIN configurado, hasPinConfigured=false y verifyPin=false', () => {
    const s = fakeStorage();
    expect(hasPinConfigured(DIARY_PIN_KEY, s)).toBe(false);
    expect(verifyPin('1234', getStoredPinHash(DIARY_PIN_KEY, s))).toBe(false);
  });

  it('al guardar el PIN se persiste solo el hash y se puede verificar', () => {
    const s = fakeStorage();
    savePinHash(DIARY_PIN_KEY, '2580', s);
    const stored = getStoredPinHash(DIARY_PIN_KEY, s);
    expect(stored).toBe(hashPin('2580'));
    expect(stored).not.toBe('2580');
    expect(hasPinConfigured(DIARY_PIN_KEY, s)).toBe(true);
    expect(verifyPin('2580', stored)).toBe(true);
    expect(verifyPin('9999', stored)).toBe(false);
  });
});
