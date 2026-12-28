import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { logger } from './logger';

describe('logger', () => {
  let spies;

  beforeEach(() => {
    spies = {
      debug: vi.spyOn(console, 'debug').mockImplementation(() => {}),
      info: vi.spyOn(console, 'info').mockImplementation(() => {}),
      warn: vi.spyOn(console, 'warn').mockImplementation(() => {}),
      error: vi.spyOn(console, 'error').mockImplementation(() => {}),
    };
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it('error y warn siempre imprimen con prefijo [miha]', () => {
    logger.error('fallo x');
    logger.warn('aviso y');
    expect(spies.error).toHaveBeenCalledWith('[miha]', 'fallo x');
    expect(spies.warn).toHaveBeenCalledWith('[miha]', 'aviso y');
  });

  it('info/debug se silencian fuera de desarrollo', async () => {
    vi.stubEnv('DEV', false);
    vi.resetModules();
    const fresh = (await import('./logger')).logger;
    fresh.info('hola');
    fresh.debug('detalle');
    expect(spies.info).not.toHaveBeenCalled();
    expect(spies.debug).not.toHaveBeenCalled();
    fresh.error('sigue saliendo');
    expect(spies.error).toHaveBeenCalledWith('[miha]', 'sigue saliendo');
  });

  it('info sí imprime en desarrollo', async () => {
    vi.stubEnv('DEV', true);
    vi.resetModules();
    const fresh = (await import('./logger')).logger;
    fresh.info('en dev');
    expect(spies.info).toHaveBeenCalledWith('[miha]', 'en dev');
  });
});
