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

Si olvidas este paso, la web carga pero se queda en modo local (solo `localStorage`):
sin cuenta y sin nube.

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

## 5. Google OAuth (opcional, sigue pendiente)

Hoy `external_google_enabled` está en `false`. Para activarlo:

1. [Google Cloud Console → Credentials](https://console.cloud.google.com/apis/credentials)
   → *Create Credentials → OAuth client ID → Web application*.
2. *Authorized redirect URI*:
   `https://gjmuqbyervryfnobrkpx.supabase.co/auth/v1/callback`
3. Copia **Client ID** y **Client Secret** en
   *Supabase → Authentication → Providers → Google* y activa el proveedor.
4. Añade también `https://miha.es` a *Authorized JavaScript origins*.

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
