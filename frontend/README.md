# Agenda Miha – Tu asistente personal con el toque de Zero Two ✨

Una agenda personal con temática de Zero Two de Darling in the FranXX, diseñada con cariño para organizar tu vida con un toque mágico.

## Características

- 🌸 **Tema Miha** – Paleta de colores verde menta, lila y rosa con partículas espaciales
- 📅 **Agenda semanal** – Organiza eventos y tareas con recordatorios
- 📓 **Diario personal** – Escribe tus pensamientos con Miha como compañera
- 🍳 **Cocina con Miha** – Busca recetas y planifica comidas semanales
- ⚡ **Energía FranXX** – Sistema de gamificación con barras de progreso
- 💬 **Avatar interactivo** – Zero Two reacciona a tus tareas y habla contigo
- 🎵 **Música ambiente** – Reproductor de Spotify integrado
- 🌟 **Easter eggs** – Haz clic 5 veces en el footer para ver a Zero Two bailar

## Requisitos

- Node.js 18+
- npm o yarn
- Una cuenta de [Supabase](https://supabase.com) para la base de datos
- Una cuenta de [Spoonacular](https://spoonacular.com/food-api/console) para recetas (opcional)

## Configuración Inicial

### 1. Clonar el repositorio

```bash
git clone <url-del-repositorio>
cd zero2-agenda/frontend
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Configurar el archivo .env.local

Crea un archivo `.env.local` en la raíz del proyecto (`frontend/.env.local`) con las siguientes variables:

```bash
# Supabase Configuration
# Obtén estas credenciales en: https://supabase.com → Project Settings → API
VITE_SUPABASE_URL=https://tu-proyecto.supabase.co
VITE_SUPABASE_ANON_KEY=tu-anon-key-aqui

# Spoonacular API (recetas)
# Obtén tu API key en: https://spoonacular.com/food-api/console
# 1. Regístrate o inicia sesión en Spoonacular
# 2. Ve a "API Console" y copia tu API key
# 3. Pégala aquí
VITE_SPOONACULAR_API_KEY=TU_API_KEY_DE_SPOONACULAR

# LibreTranslate (traducción de recetas)
# URL del servicio de traducción. Puedes usar el público o instalar tu propio:
# - Público: https://libretranslate.com
# - Local: docker run -p 5000:5000 libretranslate/libretranslate
VITE_LIBRETRANSLATE_URL=https://libretranslate.com

# API URL (backend Express, opcional)
VITE_API_URL=http://localhost:3001

# Spotify (opcional, para música ambiente)
# Obtén tu Client ID en: https://developer.spotify.com/dashboard
VITE_SPOTIFY_CLIENT_ID=tu-spotify-client-id
```

### 4. Configurar Supabase

1. Crea un proyecto en [Supabase](https://supabase.com)
2. Ejecuta el script SQL de seeding en el editor SQL de Supabase:

```sql
-- Ver archivo: src/lib/seed-schema.sql
```

Este script crea todas las tablas necesarias con RLS (Row Level Security) y políticas de seguridad para que cada usuario vea solo sus datos.

3. Habilita la autenticación por email en Supabase → Authentication → Providers → Email

### 5. Cómo obtener las claves API

#### Spoonacular API Key
1. Ve a [https://spoonacular.com/food-api/console](https://spoonacular.com/food-api/console)
2. Regístrate o inicia sesión
3. En la consola de API, encontrarás tu API key en la parte superior
4. Activa la opción "Food API" si no está activada
5. Copia la key y pégala en `VITE_SPOONACULAR_API_KEY`

#### LibreTranslate URL
- **Opción 1 (recomendado):** Usa el servicio público: `https://libretranslate.com`
- **Opción 2 (local):** Instala LibreTranslate con Docker:
  ```bash
  docker run -p 5000:5000 libretranslate/libretranslate
  ```
  Luego configura: `VITE_LIBRETRANSLATE_URL=http://localhost:5000`

#### Supabase URL y Anon Key
1. Ve a tu proyecto en [Supabase](https://supabase.com)
2. En el menú lateral, ve a **Project Settings** → **API**
3. Copia la **URL** del proyecto (algo como `https://xxxxx.supabase.co`)
4. Copia la **anon public** key de la sección **API keys**

### 6. Ejecutar el proyecto localmente

```bash
# Instalar dependencias (si no lo has hecho)
npm install

# Iniciar el servidor de desarrollo
npm run dev

# El proyecto se abrirá en: http://localhost:5173
```

### 7. Build para producción

```bash
npm run build
```

Los archivos compilados se generarán en `dist/`.

## Estructura del Proyecto

```
frontend/
├── src/
│   ├── components/
│   │   ├── Layout.jsx          # Layout principal con navbar y footer
│   │   ├── CustomCursor.jsx    # Cursor chibi Zero Two
│   │   ├── ThemeSystem.jsx     # Sistema de temas y partículas
│   │   ├── FooterEasterEgg.jsx # Easter egg del footer
│   │   └── ...
│   ├── pages/
│   │   ├── Dashboard.jsx       # Ruta raíz - Dashboard principal
│   │   ├── Diario.jsx          # Diario personal
│   │   ├── Agenda.jsx          # Agenda semanal
│   │   └── Cocina.jsx          # Cocina y planificador de comidas
│   ├── hooks/
│   │   ├── useSeedData.js      # Seeding automático tras login
│   │   ├── useTheme.js         # Hook de tema
│   │   └── ...
│   ├── lib/
│   │   ├── supabase.js         # Cliente de Supabase
│   │   └── seed-schema.sql     # Script de seeding SQL
│   └── contexts/
│       └── AuthContext.jsx     # Contexto de autenticación
├── .env.local                  # ← Tú configuras esto
└── index.css                   # Estilos globales
```

## Características Especiales

### 🌟 Seeding Automático
Después del primer login, el sistema automáticamente inserta:
- 5 entradas de diario de ejemplo con diferentes estados de ánimo
- 7 eventos de muestra para la semana en curso
- Una receta planificada para el día actual
- Hábitos y misiones de ejemplo

### 🎨 Cursor Personalizado
Un chibi de Zero Two con cuernos sigue tu ratón en escritorio. En móviles se oculta automáticamente.

### 💫 Partículas Neo-Tokyo
El tema por defecto muestra partículas de estrellas brillantes que parpadean en el fondo, creando una atmósfera de ciudad futurista.

### 🔄 Transiciones de Página
Navegación suave con efecto de deslizamiento desde la derecha usando framer-motion.

### 📱 Responsive Completo
En móviles, el footer se convierte en una barra inferior táctil con navegación rápida.

### 🎭 Easter Egg
Haz clic 5 veces seguidas en el texto "Hecho con amor para la mejor Darling ❤️" en el footer para ver a Zero Two bailar con confeti.

## Tecnologías

- **React 18.3** – Biblioteca de interfaz de usuario
- **Vite 6** – Build tool y dev server (con Vitest 4 para tests)
- **Tailwind CSS** – Framework de estilos
- **Supabase** – Autenticación y base de datos
- **Framer Motion** – Animaciones y transiciones
- **Date-fns** – Manejo de fechas
- **Canvas Confetti** – Efectos de confeti
- **Spoonacular API** – Recetas y buscador de alimentos
- **Open-Meteo API** – Clima actual en el Diario (sin API key)
- **LibreTranslate** – Traducción de texto

## APIs Utilizadas

- **Spoonacular** – Recetas y buscador de alimentos
- **LibreTranslate** – Traducción de texto
- **Spotify** – Música ambiente (opcional)
- **Supabase** – Autenticación y base de datos
- **Web Speech API** – Síntesis de voz para Zero Two

---

> **Para la mejor hija, que revisa hasta el último píxel. — Papá**
