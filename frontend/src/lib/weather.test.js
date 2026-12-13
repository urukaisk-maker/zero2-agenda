import { describe, it, expect } from 'vitest';
import {
  fetchCurrentWeather,
  weatherInfo,
  MADRID_COORDS,
} from './weather';

describe('weatherInfo (códigos WMO → emoji/español)', () => {
  it('códigos básicos', () => {
    expect(weatherInfo(0)).toEqual({ emoji: '☀️', label: 'Despejado' });
    expect(weatherInfo(3)).toEqual({ emoji: '☁️', label: 'Nublado' });
    expect(weatherInfo(45)).toEqual({ emoji: '🌫️', label: 'Niebla' });
    expect(weatherInfo(61)).toEqual({ emoji: '🌧️', label: 'Lluvia' });
    expect(weatherInfo(95)).toEqual({ emoji: '⛈️', label: 'Tormenta' });
  });

  it('sin código → fallback sin lanzar', () => {
    expect(weatherInfo(null).label).toBe('Clima no disponible');
    expect(weatherInfo(undefined).emoji).toBe('🌤️');
  });
});

const fixture = {
  current: {
    temperature_2m: 18.6,
    weather_code: 2,
    relative_humidity_2m: 64,
    wind_speed_10m: 11.3,
  },
};

describe('fetchCurrentWeather', () => {
  it('parsea la respuesta de Open-Meteo', async () => {
    const fetchFn = async (url) => {
      expect(url).toContain('api.open-meteo.com');
      expect(url).toContain(`latitude=${MADRID_COORDS.lat}`);
      return { ok: true, json: async () => fixture };
    };
    const w = await fetchCurrentWeather({ fetchFn });
    expect(w).toEqual({
      temp: 19,
      humidity: 64,
      wind: 11.3,
      emoji: '⛅',
      label: 'Parcialmente nublado',
    });
  });

  it('devuelve null si la API responde con error', async () => {
    const w = await fetchCurrentWeather({ fetchFn: async () => ({ ok: false, status: 500 }) });
    expect(w).toBeNull();
  });

  it('devuelve null si la red falla (nunca lanza)', async () => {
    const w = await fetchCurrentWeather({
      fetchFn: async () => { throw new Error('network down'); },
    });
    expect(w).toBeNull();
  });

  it('devuelve null con timeout', async () => {
    const w = await fetchCurrentWeather({
      timeoutMs: 20,
      fetchFn: (url, opts) =>
        new Promise((resolve, reject) => {
          opts?.signal?.addEventListener('abort', () =>
            reject(new DOMException('Aborted', 'AbortError'))
          );
        }),
    });
    expect(w).toBeNull();
  });

  it('devuelve null si falta temperature_2m', async () => {
    const w = await fetchCurrentWeather({
      fetchFn: async () => ({ ok: true, json: async () => ({ current: { weather_code: 1 } }) }),
    });
    expect(w).toBeNull();
  });
});
