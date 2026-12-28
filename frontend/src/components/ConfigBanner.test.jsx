// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';

const authState = {
  isSupabaseAvailable: false,
  isDemoMode: true,
  resetDemoData: vi.fn(),
};

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => authState,
}));

vi.mock('../lib/supabase', () => ({
  supabaseConfigIssue: 'Falta VITE_SUPABASE_URL',
}));

const { default: ConfigBanner } = await import('./ConfigBanner');

describe('ConfigBanner', () => {
  beforeEach(() => {
    authState.isSupabaseAvailable = false;
    authState.isDemoMode = true;
    authState.resetDemoData.mockClear();
  });

  afterEach(() => cleanup());

  it('con Supabase configurado no pinta nada', () => {
    authState.isSupabaseAvailable = true;
    const { container } = render(<ConfigBanner />);
    expect(container.firstChild).toBeNull();
  });

  it('en modo demo avisa y el botón Reiniciar datos demo llama a resetDemoData', () => {
    render(<ConfigBanner />);
    expect(screen.getByText(/Modo demo/)).toBeTruthy();
    expect(screen.getByText(/Falta VITE_SUPABASE_URL/)).toBeTruthy();
    fireEvent.click(screen.getByText('Reiniciar datos demo'));
    expect(authState.resetDemoData).toHaveBeenCalledTimes(1);
  });

  it('en producción sin configurar muestra el error, sin botón demo', () => {
    authState.isDemoMode = false;
    render(<ConfigBanner />);
    expect(screen.getByText(/Supabase no configurado/)).toBeTruthy();
    expect(screen.queryByText('Reiniciar datos demo')).toBeNull();
  });
});
