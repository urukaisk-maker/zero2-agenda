import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { safeParse, readLS, writeLS, removeLS } from './safeStorage';

function makeLS() {
  const m = new Map();
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
  };
}

beforeEach(() => {
  vi.stubGlobal('localStorage', makeLS());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('safeParse', () => {
  it('parsea JSON válido', () => {
    expect(safeParse('{"a":1}')).toEqual({ a: 1 });
    expect(safeParse('[1,2]')).toEqual([1, 2]);
  });

  it('devuelve el fallback con JSON corrupto (nunca lanza)', () => {
    expect(safeParse('{corrupto', [])).toEqual([]);
    expect(safeParse('undefined', {})).toEqual({});
    expect(safeParse('', null)).toBe(null);
  });

  it('devuelve el fallback con null/undefined', () => {
    expect(safeParse(null, 'x')).toBe('x');
    expect(safeParse(undefined, 'x')).toBe('x');
  });
});

describe('readLS', () => {
  it('lee valores guardados', () => {
    localStorage.setItem('k', '[1]');
    expect(readLS('k', [])).toEqual([1]);
  });

  it('fallback si la clave no existe', () => {
    expect(readLS('faltante', [])).toEqual([]);
    expect(readLS('faltante', {})).toEqual({});
    expect(readLS('faltante')).toBe(null);
  });

  it('fallback si el valor está corrupto (el bug original)', () => {
    localStorage.setItem('malo', '{esto no es json');
    expect(readLS('malo', [])).toEqual([]);
    expect(readLS('malo', {})).toEqual({});
  });

  it('fallback si localStorage inaccesible (modo privado)', () => {
    vi.stubGlobal('localStorage', {
      getItem: () => { throw new Error('SecurityError'); },
    });
    expect(readLS('k', [])).toEqual([]);
  });
});

describe('writeLS / removeLS', () => {
  it('escritura y lectura cruzadas', () => {
    expect(writeLS('a', { x: 1 })).toBe(true);
    expect(readLS('a')).toEqual({ x: 1 });
    removeLS('a');
    expect(readLS('a', null)).toBe(null);
  });

  it('devuelve false si la cuota está llena (nunca lanza)', () => {
    vi.stubGlobal('localStorage', {
      setItem: () => { throw new Error('QuotaExceededError'); },
    });
    expect(writeLS('k', 'v')).toBe(false);
  });
});
