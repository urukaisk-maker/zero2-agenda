<div align="center">

<img src="frontend/public/assets/anime-sakura-sky.webp" alt="Agenda Miha · Mundo Anime" width="100%" />

# 🌸 Agenda Miha · Miha.es ✨

**Espacio personal anime, agenda inteligente y estudio de peluquería profesional**  
*Un regalo creado con todo el cariño para **Miha Casimiro Marín** 💖✂️*

[![CI](https://github.com/urukaisk-maker/zero2-agenda/actions/workflows/ci.yml/badge.svg)](https://github.com/urukaisk-maker/zero2-agenda/actions/workflows/ci.yml)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-6-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-17_Tablas_RLS-3ECF8E?style=flat-square&logo=supabase&logoColor=white)](https://supabase.com/)
[![Vercel](https://img.shields.io/badge/Vercel-Ready_PWA-000000?style=flat-square&logo=vercel&logoColor=white)](https://vercel.com/)

</div>

---

## 📸 Vista previa

![Vista previa de Agenda Miha: saludo, tarjetas de Peluquería/Caja/Música, tareas de hoy, clima real de Madrid, rachas, barra flotante con Radio Miha y el panel de control abierto](docs/preview.png)

*Dashboard con clima real (Open-Meteo), tareas, rachas y el **panel de control** con la 📻 **Radio Miha** siempre lista — solo dale a ▶.*

---

## ✨ ¿Qué es Agenda Miha?

**Agenda Miha (`miha.es`)** es una aplicación web progresiva (PWA) con estética anime neón (*sakura, menta y lila*), pensada para unir en un solo lugar la vida personal, la creatividad musical y la gestión profesional de peluquería y colorimetría de Miha.

Cuenta con sincronización en la nube mediante **Supabase** (con Row Level Security por usuario), integración con **Google Calendar**, **Music Studio** persistente y el asistente **✨ Miha IA** listo para usar en todo momento sin necesidad de configurar claves API.

---

## 🌟 Secciones y Funcionalidades

| Sección | Ruta | Qué incluye |
| :--- | :--- | :--- |
| **🌸 Portada Anime & Acceso** | `/portada`, `/login`, `/registro` | Hoja de personaje holográfica con dedicatoria especial (`💌`), canvas interactivo de pétalos sakura y estrellas fugaces, 3 moods (*Sakura Darling*, *Cyber Tokyo*, *Noche Estelar*), medidor de contraseña y acceso con **email y contraseña**. |
| **🏠 Inicio** | `/dashboard` | Panel diario personalizado, resumen de tareas, rachas de hábitos y accesos directos a todos los módulos. |
| **📒 Diario** | `/diario` | Entradas privadas con estado de ánimo, etiquetas, multimedia, cápsula del tiempo y **clima real de Madrid vía Open-Meteo** (sin API key, con fallback). |
| **📅 Agenda & Calendar** | `/agenda` | Vista semanal/mensual, temporizador Pomodoro, festivos de España, importación/exportación `.ics`, enlaces 1-clic a Google Calendar e importación/exportación `.ics`. |
| **🍳 Cocina** | `/cocina` | Recetario, planificador semanal de menús y buscador de ideas. |
| **✂️ Peluquería Pro** | `/peluqueria` | Fichas técnicas de clientas y fórmulas de tinte (`salon_clients`), **múltiples temporizadores simultáneos**, calculadora de mezcla tinte/oxidante, diccionario capilar, analizador INCI y ayudante IA por clienta. |
| **💼 Caja, Tarifas & Stock** | `/salon` | Caja diaria/mensual (`salon_transactions`) con exportación CSV, control de stock de tintes/productos (`salon_stock`) con alertas de reposición + lista de pedido IA, y carta de precios editable. |
| **🎵 Music Studio** | `/musica` | Reproductor persistente con **IndexedDB** para archivos propios, ecualizador, embeds de Spotify/YouTube y barra flotante global sincronizada en toda la app. |
| **📋 Proyectos** | `/proyectos` | Tablero de proyectos personales, objetivos del salón y evolución de `miha.es`. |
| **✨ Lookbook & Visagismo** | `/lookbook` | Portfolio visual de estilos, notas de visagismo e inspiración para clientas. |
| **✈️ Viajes & Deseos** | `/viajes` | Escapadas soñadas y wishlist con barra de progreso de ahorro (`+25€` rápido) e ideas de itinerario con Miha IA. |

---

## 🤖 Miha IA (Siempre Activa, Sin API Key)

El botón **`✨ Miha IA`** de la cabecera (y los asistentes contextuales en Peluquería, Caja & Stock y Viajes) funcionan mediante una cascada en `frontend/src/lib/aiClient.js`:
1. **Clave propia** (opcional, pegada en Miha IA → Ajustes): se guarda solo en el navegador de la usuaria y se usa contra su servidor LLM. Nunca va en variables `VITE_*` (quedarían en el JS público).
2. **Motor integrado** en el navegador: respuestas locales sin red ni configuración.
3. **Respaldo gratuito de terceros** (Pollinations): solo tras un consentimiento explícito la primera vez, porque envía la conversación fuera del navegador.

---

## 🛠️ Stack Tecnológico

- **Frontend:** React 18, React Router v7, Vite 6, Tailwind CSS v4, Framer Motion, date-fns, canvas-confetti.
- **Calidad:** ESLint 9 (flat config) + Prettier, Vitest con cobertura v8 (umbrales en `frontend/vite.config.js`), todo en CI.
- **Base de datos y Auth:** Supabase (`Auth` con **email y contraseña**, más **17 tablas** protegidas con RLS definidas en `frontend/src/lib/seed-schema.sql`).
- **Almacenamiento local offline/caché:** `IndexedDB` (audio) y `localStorage` (preferencias, hábitos y respaldo local).
- **Despliegue & PWA:** `vercel.json` en raíz y `frontend/public/manifest.webmanifest` con soporte instalable en móvil y escritorio.

### Tablas de Supabase (`frontend/src/lib/seed-schema.sql`)
`events` · `diary_entries` · `time_capsules` · `missions` · `habits` · `recipes` · `meal_plan` · `task_completion` · `transactions` · `goals` · `sleep` · `projects` · `lookbook_items` · `salon_clients` · `salon_transactions` · `salon_stock` · `wishlist_trips`

---

## 🚀 Instalación y Desarrollo Local

### 1. Clonar e instalar dependencias
```bash
git clone https://github.com/urukaisk-maker/zero2-agenda.git
cd zero2-agenda/frontend
npm install
```

### 2. Configurar variables de entorno
Crea `frontend/.env.local` tomando como base `frontend/.env.example`:
```env
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu_supabase_anon_key
```

### 3. Esquema de base de datos en Supabase
Ejecuta el contenido de `frontend/src/lib/seed-schema.sql` en el **SQL Editor** de tu proyecto de Supabase para crear las 17 tablas y sus políticas RLS. El script es **idempotente**: puedes volver a ejecutarlo completo cuando cambie el esquema.

### 4. Arrancar en desarrollo
```bash
npm run dev
```
La aplicación quedará disponible en `http://localhost:5173`.

### 5. Tests
```bash
cd frontend && npm test              # 110 tests (vitest)
cd frontend && npm run test:coverage # tests + cobertura con umbrales
cd frontend && npm run lint          # ESLint (los errores bloquean CI)
```
El CI (`.github/workflows/ci.yml`) ejecuta lint, tests con cobertura y el build de producción en cada push/PR.

---

## 🐟 Despliegue con Docker / Garuda Linux

En Arch/Garuda Linux basta con Docker (o Node directo, sin contenedores).
Guía completa: **[`DEPLOY-GARUDA.md`](DEPLOY-GARUDA.md)**.

```bash
sudo pacman -S --needed docker docker-compose && sudo systemctl enable --now docker
cp .env.example .env          # rellena VITE_SUPABASE_ANON_KEY
bash scripts/deploy-garuda.sh # build + up y listo
```

> Las variables `VITE_*` se fijan al **compilar**: tras editarlas hay que recompilar
> (`docker compose up -d --build`).

---

## 🌐 Despliegue en Vercel (`miha.es`)

Guía detallada: **[`VERCEL.md`](VERCEL.md)**. Resumen: importa el repo en Vercel, añade
`VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY` en *Environment Variables* y conecta el
dominio. El `vercel.json` ya construye `frontend/` y sirve la SPA.

1. Importa el repositorio en **Vercel** (detecta Vite y `vercel.json` automáticamente).
2. **Settings → Environment Variables**: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
3. **Settings → Domains**: añade `miha.es` y `www.miha.es` (ya están en los *Redirect URLs*
   de Supabase).

---

## 📂 Estructura Principal

```text
zero2-agenda/
├── vercel.json                        # Configuración de build y rutas SPA en Vercel
├── frontend/
│   ├── index.html                     # Entrada HTML con preloader y fuentes anime
│   ├── public/
│   │   ├── manifest.webmanifest       # Manifiesto PWA (Agenda Miha)
│   │   └── assets/                    # Ilustraciones anime (.webp) e iconos SVG
│   └── src/
│       ├── AppRoutes.jsx              # Rutas públicas/anime y rutas privadas protegidas
│       ├── contexts/                  # AuthContext (Supabase email/pass) y MusicContext
│       ├── components/                # Layout, FloatingControlBar, CustomCursor, MihaAIChat...
│       ├── hooks/                     # useSeedData, useHabitTracker, useFocusMode...
│       ├── lib/                       # supabase.js, aiClient.js, googleCalendar.js, seed-schema.sql
│       └── pages/                     # AnimeAuthPage, Dashboard, Agenda, Peluqueria, SalonCaja, ViajesDeseos...
```
> El backend Express original se eliminó en la Tarea 1.1 (la app es 100 % Supabase): ver [`DEAD_CODE.md`](DEAD_CODE.md).

---

## 📚 Documentación

- [`ARCHITECTURE.md`](ARCHITECTURE.md) — cómo está montada la app y decisiones clave.
- [`SECURITY.md`](SECURITY.md) — modelo de seguridad y qué protege (y qué no).
- [`CONTRIBUTING.md`](CONTRIBUTING.md) — desarrollo, tests y convenciones de commits.
- [`DEAD_CODE.md`](DEAD_CODE.md) — inventario del código eliminado (backend Express y componentes inalcanzables).

---

<div align="center">
  <sub>Hecho con cariño para <strong>Miha Casimiro Marín</strong> · <a href="https://miha.es">Miha.es</a> 🌸✨</sub>
</div>
