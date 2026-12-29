// Service worker de Agenda Miha — PWA instalable con shell offline.
// Estrategia:
//   · Cross-origin (Supabase, Open-Meteo…): siempre red, nunca se cachea.
//   · Navegaciones: red primero, fallback al shell cacheado (SPA).
//   · Assets same-origin: cache-first con revalidación en segundo plano.
// La caché se versiona con el hash de build: main.jsx registra el SW como
// /sw.js?v=<BUILD_ID>, así que cada despliegue instala una caché nueva y la
// activación borra la anterior (sin tocar este archivo a mano).
//
// Resiliencia (bug real corregido): la instalación cachea los recursos UNO A
// UNO. Con cache.addAll, si un solo archivo falla (404 en un despliegue,
// corte de red…), la promesa rechaza y la caché queda vacía; después,
// caches.match('/index.html') devuelve undefined y respondWith(undefined)
// rompe la navegación. Aquí: cada recurso se intenta por separado y los
// fallbacks devuelven SIEMPRE un Response válido (503 si no hay caché ni red).
const BUILD_ID = new URL(self.location.href).searchParams.get('v') || 'v2';
const CACHE = `agenda-miha-${BUILD_ID}`;

const CORE = [
  '/',
  '/index.html',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/icon-512.png',
  '/favicon.svg',
  '/panel-bg.jpg',
];

const sinConexion = () =>
  new Response('Sin conexión. Vuelve a intentarlo en cuanto tengas red.', {
    status: 503,
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) =>
        Promise.all(
          CORE.map((url) =>
            cache.add(url).catch((err) => {
              console.warn(`SW: no se pudo precachear ${url}`, err);
            })
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // Supabase/Open-Meteo/etc.

  // Navegación (entrada a la SPA): red primero, shell cacheado si no hay red.
  // Nunca responder undefined: si tampoco hay caché, un 503 controlado.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = (await caches.match('/index.html')) || (await caches.match('/'));
        return cached || sinConexion();
      })
    );
    return;
  }

  // Assets: cache-first + actualización en segundo plano
  event.respondWith(
    caches.match(request).then((cached) => {
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached || sinConexion());
      return cached || network;
    })
  );
});
