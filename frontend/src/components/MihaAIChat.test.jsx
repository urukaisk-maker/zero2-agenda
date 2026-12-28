// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MihaAIChat from './MihaAIChat';

function renderChat() {
  return render(
    <MemoryRouter>
      <MihaAIChat isOpen onClose={() => {}} onOpen={() => {}} />
    </MemoryRouter>,
  );
}

describe('MihaAIChat (smoke + consentimiento Pollinations)', () => {
  let fetchSpy;

  beforeEach(() => {
    localStorage.clear();
    // jsdom no implementa scrollIntoView
    Element.prototype.scrollIntoView = vi.fn();
    fetchSpy = vi.fn(async () => ({ ok: true, json: async () => ({}) }));
    vi.stubGlobal('fetch', fetchSpy);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('se renderiza abierto sin lanzar (regresión: imports de opt-in)', async () => {
    renderChat();
    expect(await screen.findByPlaceholderText(/Pregúntame lo que quieras/)).toBeTruthy();
  });

  it('sin clave ni opt-in: el primer envío pide consentimiento y no llama a ningún endpoint', async () => {
    renderChat();
    const input = await screen.findByPlaceholderText(/Pregúntame lo que quieras/);
    fireEvent.change(input, { target: { value: 'hola Miha' } });
    fireEvent.click(screen.getByText('Enviar'));

    const dialog = await screen.findByRole('dialog');
    expect(dialog.getAttribute('aria-labelledby')).toBe('cloud-consent-title');
    expect(fetchSpy).not.toHaveBeenCalled();

    // "No, solo integrado": guarda la elección y responde el motor local
    fireEvent.click(screen.getByText('No, solo integrado'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(localStorage.getItem('miha_pollinations_optin')).toBe('no');
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('con opt-in previo "yes" el envío usa la red sin volver a preguntar', async () => {
    localStorage.setItem('miha_pollinations_optin', 'yes');
    renderChat();
    const input = await screen.findByPlaceholderText(/Pregúntame lo que quieras/);
    fireEvent.change(input, { target: { value: 'hola Miha' } });
    fireEvent.click(screen.getByText('Enviar'));

    await waitFor(() => expect(fetchSpy).toHaveBeenCalled());
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
