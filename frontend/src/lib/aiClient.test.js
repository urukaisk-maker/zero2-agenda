import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import {
  getAIConfig,
  getPollinationsOptIn,
  setPollinationsOptIn,
  sendMihaAIChat,
} from './aiClient';

function stubLocalStorage() {
  const store = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  });
  return store;
}

const okResponse = (content) => ({
  ok: true,
  json: async () => ({ choices: [{ message: { content } }] }),
});

let fetchMock;

beforeEach(() => {
  stubLocalStorage();
  fetchMock = vi.fn(async () => okResponse('Respuesta remota'));
  vi.stubGlobal('fetch', fetchMock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe('configuración de IA', () => {
  it('la clave solo viene de localStorage (Ajustes), nunca de import.meta.env', () => {
    // La variable de entorno legacy de la clave LLM no debe usarse nunca:
    // Vite la hornearía en el JS público.
    vi.stubEnv(['VITE', 'LLM', 'API', 'KEY'].join('_'), 'clave-que-no-deberia-usarse');
    expect(getAIConfig().apiKey).toBe('');
  });

  it('con clave guardada en Ajustes se usa el servidor propio', async () => {
    localStorage.setItem('miha_llm_api_key', 'mi-clave-propia');
    localStorage.setItem('miha_llm_base_url', 'https://llm.example/v1');

    const cfg = getAIConfig();
    expect(cfg.apiKey).toBe('mi-clave-propia');

    const res = await sendMihaAIChat({ messages: [{ role: 'user', content: 'hola' }] });
    expect(res.source).toBe('custom');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, opts] = fetchMock.mock.calls[0];
    expect(url).toBe('https://llm.example/v1/chat/completions');
    expect(opts.headers.Authorization).toBe('Bearer mi-clave-propia');
  });
});

describe('respaldo gratuito de Pollinations (opt-in)', () => {
  it('sin opt-in NO se llama a ningún endpoint y responde el motor integrado', async () => {
    expect(getPollinationsOptIn()).toBeNull();

    const res = await sendMihaAIChat({ messages: [{ role: 'user', content: 'hola' }] });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(res.source).toBe('local-builtin');
  });

  it('con allowCloudFree explícito sí se usa Pollinations', async () => {
    setPollinationsOptIn('yes');
    expect(getPollinationsOptIn()).toBe('yes');

    const res = await sendMihaAIChat({
      messages: [{ role: 'user', content: 'hola' }],
      allowCloudFree: true,
    });

    expect(res.source).toBe('cloud-free');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain('pollinations.ai');
  });

  it('setPollinationsOptIn guarda y borra la elección', () => {
    setPollinationsOptIn('no');
    expect(getPollinationsOptIn()).toBe('no');
    setPollinationsOptIn(null);
    expect(getPollinationsOptIn()).toBeNull();
  });
});
