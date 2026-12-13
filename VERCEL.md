# ▲ Despliegue público en Vercel (`miha.es`)

El repo ya está preparado: `vercel.json` en la raíz construye `frontend/` y publica
`frontend/dist` como SPA con rewrites y cabeceras de seguridad.

> **No necesitas el backend Express en Vercel.** El frontend habla **directamente con
> Supabase** (`@supabase/supabase-js` + RLS). Los únicos `fetch('/api/...')` que quedan
> están en componentes antiguos (`Diary.jsx`, `Habits.jsx`, `Kitchen.jsx`, `Missions.jsx`,
> `StatsDashboard.jsx`) que **no están importados por ninguna página**.

---

## 1. Importar el proyecto

1. Entra en [vercel.com/new](https://vercel.com/new) → **Import Git Repository**.
2. Selecciona `urukaisk-maker/zero2-agenda`.
3. Vercel leerá `vercel.json`; **no cambies** Framework/Install/Build/Output:
   - Framework: `Vite`
   - Install: `cd frontend && npm install`
   - Build: `cd frontend && npm run build`
   - Output: `frontend/dist`

## 2. Variables de entorno (¡imprescindible!)

*Settings → Environment Variables* (marca **Production**, **Preview** y **Development**):

| Nombre | Valor |
| :--- | :--- |
| `VITE_SUPABASE_URL` | `https://gjmuqbyervryfnobrkpx.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | *(la `anon` key del proyecto)* |

Opcionales (Miha IA ya funciona sin ellas):

| Nombre | Valor |
| :--- | :--- |
| `VITE_LLM_API_URL` | p. ej. `/v1` |
| `VITE_LLM_MODEL` | `auto` |

> Son **públicas por diseño** (acaban en el bundle). El acceso lo limitan las políticas
> RLS. **Nunca** pongas aquí la `service_role` / `sb_secret_...`.

**Si olvidas este paso**, la web carga pero el login está bloqueado: aparece un aviso
"Supabase no configurado" y no se crean usuarios falsos. Para recuperar el antiguo
comportamiento de demo (datos solo en `localStorage` del navegador) define además
`VITE_DEMO_MODE=true`.

## 3. Dominio `miha.es`

1. *Settings → Domains* → **Add** → `miha.es` y `www.miha.es`.
2. En tu proveedor de DNS (o usando los nameservers de Vercel):
   - `A` `@` → `76.76.21.21`
   - `CNAME` `www` → `cname.vercel-dns.com`
3. Espera la emisión del certificado (unos minutos).

## 4. Supabase (ya revisado)

En el proyecto `gjmuqbyervryfnobrkpx`:

- `site_url` = `https://miha.es` ✅
- `uri_allow_list` incluye `https://miha.es/**`, `https://www.miha.es/**`,
  `https://*.vercel.app/**`, `http://localhost` y `http://localhost:5173/**` ✅
- `mailer_autoconfirm` = `true` (alta por email sin confirmar) ✅
- **RLS activo en las 17 tablas** con políticas por usuario ✅

Si añades un dominio nuevo, recuerda añadirlo también a `uri_allow_list` o el login
rebotará con *"redirect not allowed"*.

## 5. Autenticación: solo email

El acceso es **email + contraseña**; no hay OAuth de Google que configurar.
En el proyecto Supabase ya está:

- `external_email_enabled` = `true`
- `mailer_autoconfirm` = `true` (alta inmediata, sin correo de confirmación)
- `external_google_enabled` = `false` (desactivado a propósito)

## 6. Verificación tras el deploy

```bash
curl -sI https://miha.es | head -1                     # 200
curl -s https://miha.es/portada -o /dev/null -w '%{http_code}\n'   # 200 (SPA)
chunk=$(curl -s https://miha.es | grep -o 'assets/[^"]*\.js' | head -1)
curl -s "https://miha.es/$chunk" | grep -o gjmuqbyervryfnobrkpx | head -1
```

El último comando debe imprimir el ref: confirma que Supabase se compiló dentro.

---

## Diferencias con el despliegue local (Docker)

| | Docker (Garuda) | Vercel |
| :--- | :--- | :--- |
| Frontend | nginx + `dist` | CDN de Vercel |
| Backend Express | sí (puerto 3001, proxy `/api`) | no se despliega (no se usa) |
| Datos | Supabase | Supabase |
| Coste | tu máquina | plan gratuito |

## Notas del `vercel.json`

- El rewrite es `/((?!api/).*)`: sirve `index.html` para cualquier ruta **excepto `/api/*`**,
  para no enmascarar errores de API con un `200` de HTML.
- `/assets/*` va con `Cache-Control: immutable` (los ficheros llevan hash).
- `X-Frame-Options: SAMEORIGIN` para evitar clickjacking.

---

## 🧪 Simulación del build de Vercel (verificada)

Antes de importar el repo se reprodujo el pipeline completo de Vercel en limpio:

```bash
git clone --depth 1 https://github.com/urukaisk-maker/zero2-agenda.git
cd zero2-agenda/frontend
npm ci                      # equivalente a installCommand
VITE_SUPABASE_URL=... VITE_SUPABASE_ANON_KEY=... npm run build
```

Resultado:

| Comprobación | Resultado |
| :--- | :--- |
| `npm ci` con `package-lock.json` | 147 paquetes, sin conflictos |
| `vite build` | ✔ `dist/` con `index.html`, `favicon.svg`, `manifest.webmanifest` + 3 ficheros en `assets/` |
| `/`, `/portada`, `/dashboard`, `/diario`, `/agenda`, `/peluqueria`, `/musica`, `/viajes` | `200` + `index.html` (SPA) |
| `/api/*` | `404` (no se sirve HTML como API) |
| Supabase en el chunk JS | presente |
| PWA: `manifest.webmanifest` + `favicon.svg` | existen y se sirven |

### Sobre el aviso de "chunk grande"

`index-*.js` pesa ~1,2 MB (341 kB gzip). **No es un error**, solo un aviso de Vite.
Si en el móvil quieres acelerar la primera carga, se puede dividir por rutas:

```js
// vite.config.js
build: { rollupOptions: { output: { manualChunks: {
  react: ['react', 'react-dom', 'react-router-dom'],
  charts: ['chart.js', 'react-chartjs-2'],
  motion: ['framer-motion'],
} } } }
```

### Referencias internas a `localhost` (falso positivo)

Al inspeccionar el bundle aparecen `http://localhost:9999` y `/api/broadcast`. Son
constantes internas de `@supabase/auth-js` (`GOTRUE_URL`) y `@supabase/realtime-js`
(ruta del websocket). **No son peticiones de la app** y no afectan en producción.
