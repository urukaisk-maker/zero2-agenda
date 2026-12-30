// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, act, cleanup } from '@testing-library/react';

// Sin Supabase: el contexto entra en modo demo (login local).
vi.mock('../lib/supabase', () => ({
  supabase: null,
  isSupabaseAvailable: false,
  isDemoMode: true,
  SUPABASE_MISSING_MSG: 'Supabase no configurado (mock en test)',
}));

const { AuthProvider, useAuth } = await import('./AuthContext');

let api;
function Probe() {
  api = useAuth();
  return null;
}

describe('AuthContext (modo demo)', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => cleanup());

  it('login demo → logout → login devuelve el MISMO id de usuario', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );

    let firstId;
    await act(async () => {
      const res = await api.login('miha@test.es', 'password123');
      expect(res.success).toBe(true);
    });
    firstId = api.user?.id;
    expect(firstId).toBeTruthy();
    expect(firstId.startsWith('mock-user-')).toBe(true);

    await act(async () => {
      await api.logout();
    });

    let secondId;
    await act(async () => {
      const res = await api.login('miha@test.es', 'password123');
      expect(res.success).toBe(true);
    });
    secondId = api.user?.id;
    expect(secondId).toBe(firstId);
  });

  it('register demo de Miha prevé su buzón personal miha@miha.es', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );

    await act(async () => {
      const res = await api.register('personal@correo.es', 'password123', 'Miha Casimiro Marín');
      expect(res.success).toBe(true);
    });
    expect(api.user.user_metadata.miha_mailbox_localpart).toBe('miha');
    expect(localStorage.getItem(`mihaMailbox:${api.user.id}`)).toContain('miha@miha.es');
  });

  it('register demo de otra persona NO reserva el buzón de Miha', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );

    await act(async () => {
      const res = await api.register('lucia@correo.es', 'password123', 'Lucía Fernández');
      expect(res.success).toBe(true);
    });
    expect(api.user.user_metadata.miha_mailbox_localpart).toBeUndefined();
    expect(localStorage.getItem(`mihaMailbox:${api.user.id}`)).toBeNull();
  });

  it('resetDemoData en demo borra los datos locales y recarga', async () => {
    render(
      <AuthProvider>
        <Probe />
      </AuthProvider>
    );

    await act(async () => {
      await api.login('miha@test.es', 'password123');
    });
    const idBefore = api.user.id;
    localStorage.setItem(`events_${idBefore}`, '[]');
    expect(localStorage.getItem('miha:mock-user-id')).toBe(idBefore);

    const reload = vi.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      value: { ...originalLocation, reload },
      configurable: true,
    });
    try {
      await act(async () => {
        await api.resetDemoData();
      });
    } finally {
      Object.defineProperty(window, 'location', {
        value: originalLocation,
        configurable: true,
      });
    }
    expect(reload).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem('miha:mock-user-id')).toBeNull();
    expect(localStorage.getItem(`events_${idBefore}`)).toBeNull();
  });
});
