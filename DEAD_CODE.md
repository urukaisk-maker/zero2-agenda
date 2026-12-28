# Código muerto eliminado (Tarea 1.1)

Fecha: 2026-12-28 · Rama: `arena/e6b4ebf9-zero2-agenda`

## Método de verificación

Se calculó el grafo de imports alcanzable desde `frontend/src/main.jsx`
siguiendo `import from` e `import()` dinámicos. Los archivos de abajo **no
aparecían en el grafo**: ningún archivo vivo los importa. Además, los únicos
consumidores de la API del backend Express (`/api/*` con prop `token` que
nada suministraba) eran componentes de esta lista; la app real funciona 100 %
contra Supabase (`AppRoutes.jsx` → páginas → `lib/supabase.js`).

## Eliminado

### Backend completo

- `backend/` entero (`server.js`, tests, `Dockerfile`, `package.json`).
  Su almacén JSON (`backend/data/*.json`, gitignorado) no se migraba a ningún
  sitio porque ningún dato real pasaba por él. Si hiciera falta recuperarlo,
  está en el historial de Git anterior a este commit.

### Componentes/hooks inalcanzables (15)

- `frontend/src/components/CalendarView.jsx`
- `frontend/src/components/CustomizationPanel.jsx`
- `frontend/src/components/Dashboard.jsx`
- `frontend/src/components/Diary.jsx`
- `frontend/src/components/GamificationSystem.jsx`
- `frontend/src/components/Habits.jsx`
- `frontend/src/components/Kitchen.jsx`
- `frontend/src/components/MagicalFooter.jsx`
- `frontend/src/components/Missions.jsx`
- `frontend/src/components/PomodoroTimer.jsx`
- `frontend/src/components/RippleEffect.jsx`
- `frontend/src/components/StatsDashboard.jsx`
- `frontend/src/components/ZeroTwoAvatar.jsx`
- `frontend/src/components/index.jsx` (barrel solo de componentes muertos)
- `frontend/src/hooks/useToast.jsx`

### Exports sin ningún importador en `frontend/src/lib/supabase.js`

- `auth` (la autenticación real vive en `contexts/AuthContext.jsx`)
- `db` (ninguna página lo usa; todas hablan con `supabase.from()` directo)
- `api` (Spoonacular/LibreTranslate viven en `services/` y páginas)

Se mantiene intacta la creación del cliente y los exports de configuración
(`supabase`, `isSupabaseAvailable`, `isDemoMode`, `SUPABASE_MISSING_MSG`,
`supabaseConfigIssue`).

### Dependencias npm que solo usaba el código muerto

- `react-draggable` (sin ningún import en todo `frontend/src`)
- `chart.js` + `react-chartjs-2` (solo los importaba `StatsDashboard.jsx`)

Se mantienen `services/anilist.js` y `services/spoonacular.js`: los usan
componentes **vivos** (`components/AnimeList.jsx`, `components/KitchenDashboard.jsx`).

## Limpieza asociada

- `docker-compose.yml`: fuera el servicio `backend` (y su healthcheck, puerto
  3001, volumen de datos y `depends_on`).
- `frontend/nginx.conf`: fuera el proxy `location /api` → `zero2-backend`.
- `frontend/vite.config.js`: fuera los proxies de dev `/api` y `/v1` a `127.0.0.1:3001`.
- `vercel.json`: la reescritura SPA ya no excluye `/api/`.
- `scripts/deploy-garuda.sh` y `scripts/check-deploy.sh`: fuera las
  comprobaciones del proxy `/api` y del contenedor `backend`.

## Verificación

Tras el borrado: `npm test` y `npm run build` en verde. Si algún archivo
vivo hubiera importado algo de esta lista, el build habría fallado.
