# Arquitectura — Agenda Miha

Mapa rápido del sistema tras la limpieza completa (Fases 0–6). Para el
detalle de seguridad ver [`SECURITY.md`](SECURITY.md); para el código
eliminado, [`DEAD_CODE.md`](DEAD_CODE.md).

## Vista general

```
┌──────────────────────────────────────────────────────────────┐
│  SPA React 18 + Vite 6 (frontend/) — PWA instalable          │
│                                                              │
│  main.jsx → AppRoutes.jsx (Router v7)                        │
│    ├─ AuthProvider (contexts/AuthContext.jsx)                │
│    ├─ MusicProvider (contexts/MusicContext.jsx + IndexedDB)  │
│    ├─ pages/  Dashboard · Agenda · Diario · Peluquería ·     │
│    │          SalónCaja · Cocina · Música · Proyectos ·      │
│    │          Lookbook · Viajes · AnimeAuthPage              │
│    └─ components/ FloatingControlBar · MihaAIChat · …        │
└───────────────┬──────────────────────────┬───────────────────┘
                │                          │
         Supabase (PostgREST/Auth)    Servicios externos
         17 tablas con RLS            Open-Meteo · Spoonacular ·
         seed-schema.sql              AniList · Google Calendar ·
                                      Pollinations (opt-in)
```

No hay backend propio: el servidor Express original se eliminó (Tarea 1.1,
ver `DEAD_CODE.md`). Todo el acceso a datos pasa por `@supabase/supabase-js`
con la anon key + RLS por usuario.

## Piezas clave

### Auth y modo demo (`contexts/AuthContext.jsx`, `lib/supabase*.js`)

- Login email/contraseña vía Supabase Auth. `lib/supabaseConfig.js` valida
  URL + formato de clave y produce un diagnóstico legible
  (`supabaseConfigIssue`) que muestra `ConfigBanner`.
- Sin Supabase: en desarrollo (o con `VITE_DEMO_MODE=true`) la app entra en
  **modo demo** con datos en `localStorage`. La identidad demo es **persistente
  por navegador** (`lib/demoUser.js`): el id se genera una vez, así los datos
  `events_<userId>` etc. sobreviven entre sesiones, y el banner ofrece
  *Reiniciar datos demo*.
- En producción sin configurar, el login se bloquea con aviso (sin fallback
  silencioso a local).

### Seed de bienvenida (`hooks/useSeedData.js`)

Al primer login se siembran datos de ejemplo **una sola vez**: la bandera
persistente `miha:seeded:<userId>` en `localStorage` garantiza que borrar
todos los eventos después no resucita los datos de ejemplo.

### Datos locales (`lib/`, `contexts/MusicContext.jsx`)

- `safeStorage.js`: lectura/escritura segura de `localStorage` con fallback.
- Música propia en **IndexedDB** (`miha_music_db`); favoritos y última pista
  en `localStorage`. La radio generativa vive en `lib/radio.js`
  (`MihaRadio`, estaciones, progresiones) y se crea perezosa al primer play.

### Miha IA (`lib/aiClient.js`, `components/MihaAIChat.jsx`)

Cascada de respuestas por sección de la app:

1. **Clave propia** guardada en el navegador (Ajustes) contra el servidor LLM
   configurado por la usuaria. Nunca en variables `VITE_*`.
2. **Motor local integrado** (sin red): respuestas por patrones sobre las
   secciones de la app.
3. **Respaldo gratuito** (Pollinations OpenAI-compatible): solo con
   consentimiento explícito (`miha_pollinations_optin`); la primera vez sin
   clave, el chat pregunta antes de enviar nada a terceros.

### Backup / restauración (`lib/backup.js`)

Exporta las 17 tablas a JSON. La restauración es **idempotente**:
deduplicación contra la BD y dentro del archivo (huella por campos naturales),
inserción por chunks con reintento fila a fila, caps de tamaño/filas y anti
mass-assignment (`id` fuera, `user_id` forzado).

### PIN visual (`lib/pinLock.js`)

Bloqueo de pantalla del Diario y de Klaxo-coins: hash del PIN en
`localStorage`, sin PIN compartido en el bundle. Documentado como bloqueo
visual (Opción A); la protección real en servidor (Opción B) queda como
mejora futura explícita en el código.

### PWA y caché (`public/sw.js`, `vite.config.js`)

Service worker con estrategia: cross-origin siempre red; navegaciones
red-primero con fallback al shell; assets same-origin cache-first +
revalidación. La caché se versiona por hash de build: Vite inyecta
`__BUILD_ID__` y `main.jsx` registra `/sw.js?v=<BUILD_ID>`; cada despliegue
instala una caché nueva y borra la anterior.

## Despliegue

- **Vercel** (principal): `vercel.json` en la **raíz** es el canónico
  (construye `frontend/`). Variables: `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_ANON_KEY` (+ opcional `VITE_DEMO_MODE`). Nunca secretos.
- **Docker**: `docker-compose.yml` → `frontend/Dockerfile` (build Vite +
  nginx). Las `VITE_*` van como build args y se hornean al compilar.
  `frontend/nginx.conf` sirve la SPA con cabeceras de seguridad y caché
  inmutable para `/assets/`.
- **Garuda/Linux local**: `scripts/deploy-garuda.sh` (ver `DEPLOY-GARUDA.md`).

## Calidad (CI)

`.github/workflows/ci.yml`: ESLint (errores bloquean) → Vitest con cobertura
v8 y umbrales ratchet sobre `src/lib`, `useSeedData` y `MihaAIChat` → build.
Estilo: Prettier + EditorConfig, aplicado por archivo tocado (sin reformateos
masivos).
