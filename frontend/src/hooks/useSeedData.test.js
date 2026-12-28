// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act, waitFor } from '@testing-library/react';

// Mock de Supabase hoisteado: responde 0 eventos y registra los inserts.
const { mockSupabase, inserts } = vi.hoisted(() => {
  const insertsLog = [];
  const mockSupabase = {
    from: (table) => ({
      select: () => ({
        eq: async () => ({ count: 0, error: null }),
      }),
      insert: async (rows) => {
        insertsLog.push({ table, rows });
        return { error: null };
      },
    }),
  };
  return { mockSupabase, inserts: insertsLog };
});

vi.mock('../lib/supabase', () => ({ supabase: mockSupabase }));

const { useSeedData, seedFlagKey } = await import('./useSeedData');

describe('useSeedData (bandera de seed en localStorage)', () => {
  let setItemSpy;

  beforeEach(() => {
    inserts.length = 0;
    localStorage.clear();
    setItemSpy = vi.spyOn(Storage.prototype, 'setItem');
  });

  afterEach(() => {
    setItemSpy.mockRestore();
  });

  it('primera vez: siembra datos de ejemplo y marca la bandera', async () => {
    const user = { id: 'user-1' };
    renderHook(() => useSeedData(user));

    await waitFor(() => expect(inserts.length).toBeGreaterThan(0));
    await waitFor(() =>
      expect(
        setItemSpy.mock.calls.some(([k]) => k === seedFlagKey('user-1'))
      ).toBe(true)
    );
    // inserts en varias tablas (diary_entries, events, meal_plan, habits, missions)
    const tables = inserts.map((i) => i.table);
    expect(tables).toContain('events');
    expect(tables).toContain('diary_entries');
    expect(localStorage.getItem(seedFlagKey('user-1'))).toBe('1');
  });

  it('con bandera ya presente NO vuelve a sembrar aunque events==0', async () => {
    localStorage.setItem(seedFlagKey('user-2'), '1');
    setItemSpy.mockClear();

    renderHook(() => useSeedData({ id: 'user-2' }));

    // Damos un respiro: con la bandera, ni siquiera debería consultar.
    await act(async () => {
      await new Promise((r) => setTimeout(r, 50));
    });
    expect(inserts).toEqual([]);
  });

  it('usuario null no siembra nada', async () => {
    renderHook(() => useSeedData(null));
    await act(async () => {
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(inserts).toEqual([]);
  });
});
