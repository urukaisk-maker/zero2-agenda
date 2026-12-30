// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';

const mocks = vi.hoisted(() => ({
  user: {
    id: 'user-1',
    email: 'personal@correo.es',
    user_metadata: { full_name: 'Miha Casimiro Marín' },
  },
  loadMyMailbox: vi.fn(),
  activateMailbox: vi.fn(),
  resetMailboxPassword: vi.fn(),
  syncMailboxStatus: vi.fn(),
}));

vi.mock('../contexts/AuthContext', () => ({
  useAuth: () => ({ user: mocks.user }),
}));

vi.mock('../lib/mailboxService', () => ({
  loadMyMailbox: mocks.loadMyMailbox,
  activateMailbox: mocks.activateMailbox,
  resetMailboxPassword: mocks.resetMailboxPassword,
  syncMailboxStatus: mocks.syncMailboxStatus,
}));

const { default: Correo } = await import('./Correo');

const pendingProfile = {
  user_id: 'user-1',
  display_name: 'Miha Casimiro Marín',
  mailbox_localpart: 'miha',
  mailbox_address: 'miha@miha.es',
  mailbox_status: 'pending_activation',
  ovh_account_id: '',
  ovh_platform_id: '',
  ovh_slot_id: '',
  last_error: '',
  created_at: '',
  updated_at: '',
};

describe('Correo', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.loadMyMailbox.mockResolvedValue({
      profile: pendingProfile,
      source: 'supabase',
      setupMissing: false,
      restricted: false,
    });
  });

  afterEach(() => cleanup());

  it('muestra la dirección @miha.es reservada y el formulario de activación', async () => {
    render(<Correo />);

    expect(await screen.findByText('miha@miha.es')).toBeTruthy();
    expect(screen.getByText(/pendiente de activar/i)).toBeTruthy();
    expect(screen.getByLabelText('Contraseña del buzón')).toBeTruthy();
    expect(screen.getByLabelText('Repite la contraseña')).toBeTruthy();
  });

  it('no permite activar si las contraseñas no coinciden', async () => {
    render(<Correo />);
    await screen.findByText('miha@miha.es');

    fireEvent.change(screen.getByLabelText('Contraseña del buzón'), {
      target: { value: 'Segura123!' },
    });
    fireEvent.change(screen.getByLabelText('Repite la contraseña'), {
      target: { value: 'Segura124!' },
    });

    const button = screen.getByRole('button', { name: /Activar mi correo/i });
    expect(button.disabled).toBe(true);
    expect(mocks.activateMailbox).not.toHaveBeenCalled();
  });

  it('activa el buzón enviando la contraseña una sola vez', async () => {
    mocks.activateMailbox.mockResolvedValue({
      success: true,
      message: 'Tu buzón está activo',
      profile: { ...pendingProfile, mailbox_status: 'ready' },
    });

    render(<Correo />);
    await screen.findByText('miha@miha.es');

    fireEvent.change(screen.getByLabelText('Contraseña del buzón'), {
      target: { value: 'Segura123!' },
    });
    fireEvent.change(screen.getByLabelText('Repite la contraseña'), {
      target: { value: 'Segura123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Activar mi correo/i }));

    await waitFor(() => {
      expect(mocks.activateMailbox).toHaveBeenCalledWith(mocks.user, 'Segura123!');
    });
    expect(await screen.findByText('Tu buzón está activo')).toBeTruthy();
    expect(screen.getByRole('link', { name: /Abrir mi correo en OVH/i }).getAttribute('href')).toBe(
      'https://www.ovhcloud.com/es/mail/',
    );
  });

  it('si falta desplegar la Edge Function, avisa en vez de fallar al activar', async () => {
    mocks.loadMyMailbox.mockResolvedValueOnce({
      profile: pendingProfile,
      source: 'supabase',
      setupMissing: false,
      restricted: false,
      provisioningWarning: {
        code: 'function_not_deployed',
        message: 'El servicio de activación de correo aún no está desplegado en Supabase',
      },
    });

    render(<Correo />);

    expect(await screen.findByText(/Servicio de correo aún no conectado/i)).toBeTruthy();
    expect(screen.getByText('miha@miha.es')).toBeTruthy();
  });

  it('para otra cuenta muestra que el buzón es solo de Miha y oculta el formulario', async () => {
    mocks.loadMyMailbox.mockResolvedValueOnce({
      profile: null,
      source: 'restricted',
      setupMissing: false,
      restricted: true,
    });

    render(<Correo />);

    expect(await screen.findByText(/Solo para Miha Casimiro Marín/i)).toBeTruthy();
    expect(screen.queryByLabelText('Contraseña del buzón')).toBeNull();
    expect(screen.queryByText('miha@miha.es', { selector: 'p' })).toBeNull();
  });
});
