// Clima real vía Open-Meteo (gratuito, sin API key).
// https://open-meteo.com/en/docs — códigos WMO interpretados en español.

export const MADRID_COORDS = { lat: 40.4168, lon: -3.7038 };

// Rangos WMO en orden ascendente (el primero con max >= code gana)
const WMO_RANGES = [
  { max: 0, emoji: '☀️', label: 'Despejado' },
  { max: 1, emoji: '🌤️', label: 'Mayormente despejado' },
  { max: 2, emoji: '⛅', label: 'Parcialmente nublado' },
  { max: 3, emoji: '☁️', label: 'Nublado' },
  { max: 48, emoji: '🌫️', label: 'Niebla' },
  { max: 57, emoji: '🌦️', label: 'Chubascos' },
  { max: 67, emoji: '🌧️', label: 'Lluvia' },
  { max: 77, emoji: '❄️', label: 'Nieve' },
  { max: 82, emoji: '🌧️', label: 'Chubascos fuertes' },
  { max: 86, emoji: '❄️', label: 'Nieve' },
  { max: 99, emoji: '⛈️', label: 'Tormenta' },
];

// Traduce un código WMO a emoji + etiqueta en español
export function weatherInfo(code) {
  if (code == null || Number.isNaN(Number(code))) {
    return { emoji: '🌤️', label: 'Clima no disponible' };
  }
  const n = Number(code);
  const range = WMO_RANGES.find((r) => n <= r.max) || WMO_RANGES[WMO_RANGES.length - 1];
  return { emoji: range.emoji, label: range.label };
}

// Clima actual. Devuelve { temp, humidity, wind, emoji, label } o null
// (sin red, API caída, timeout…) para que la UI caiga al mock sin romper.
export async function fetchCurrentWeather({
  lat = MADRID_COORDS.lat,
  lon = MADRID_COORDS.lon,
  fetchFn = (...args) => globalThis.fetch(...args),
  timeoutMs = 6000,
} = {}) {
  const url =
    'https://api.open-meteo.com/v1/forecast' +
    `?latitude=${lat}&longitude=${lon}` +
    '&current=temperature_2m,weather_code,relative_humidity_2m,wind_speed_10m' +
    '&timezone=Europe%2FMadrid';

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const res = await fetchFn(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) return null;
    const data = await res.json();
    const current = data?.current;
    if (!current || current.temperature_2m == null) return null;
    const info = weatherInfo(current.weather_code);
    return {
      temp: Math.round(current.temperature_2m),
      humidity: current.relative_humidity_2m ?? null,
      wind: current.wind_speed_10m ?? null,
      ...info,
    };
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}
