# Seguridad de la Agenda Miha

Revisión del 31/12/2026 («prueba para los hackers malos»).

## Ya protegido

- **Sin secretos en el navegador ni en GitHub.** Las claves de OVH viven
  solo como secrets de la Edge Function `provision-mailbox`; el historial
  de git no contiene ninguna clave. Los `.env` están en `.gitignore`.
- **Base de datos (RLS):** todas las tablas tienen Row Level Security con
  políticas `auth.uid() = user_id` (ver `frontend/src/lib/seed-schema.sql`).
  Otra cuenta jamás puede leer los datos de Miha.
- **Buzón solo-Miha:** la Edge Function exige JWT válido y que la cuenta
  sea la de la titular (`mailbox_restricted` en caso contrario). La
  contraseña del buzón nunca se guarda.
- **Anti-XSS:** todo el HTML de terceros se renderiza tras `DOMPurify`
  (`frontend/src/lib/sanitize.js`).
- **Dependencias:** `npm audit` en producción = 0 vulnerabilidades
  (1 moderada solo en tooling de desarrollo: `semver`, no llega al navegador).

## Cambios del 31/12/2026

1. **Registro público cerrado (en la app).** `AuthContext.register`
   rechaza el alta cuando hay Supabase configurado y las rutas
   `/registro` y `/register` redirigen a `/login`. El modo demo local
   (sin servidor) se mantiene porque solo existe en desarrollo.
2. **Cabecera CSP** en `vercel.json` (`Content-Security-Policy`):
   `script-src 'self'` + hash del script inline de la guía,
   `object-src 'none'`, `frame-ancestors 'none'`, etc.

   ⚠️ Si se edita el `<script>` de `guia-miha.html`, hay que recalcular
   su hash (`sha256` del contenido exacto) y actualizar la CSP en
   `vercel.json`; si no, los pétalos/checklist/botón imprimir de la guía
   dejarán de funcionar (el resto de la guía se sigue viendo).

## Pendiente en el servidor (1 minuto, manual)

El cierre completo del registro se refuerza en Supabase:

- Dashboard → **Authentication → Providers → Email** → desactivar
  *«Allow new users to sign up»*. La cuenta de Miha (ya creada) sigue
  pudiendo entrar con normalidad.

## Notas / higiene

- La clave de IA («Miha IA») se guarda solo en el navegador de Miha
  (`localStorage`): no usar ordenadores compartidos.
- `VITE_SPOONACULAR_API_KEY` se incrustaría en el JS público si se define
  en el build: riesgo bajo (cuota), pero no es una clave «privada».
- Sigue pendiente revocar el token de Supabase que se pegó una vez en un
  chat (ver historial de la sesión): en Supabase → Settings → Access
  Tokens, revocar el token antiguo.
