# Correo @miha.es — buzón personal de Miha Casimiro Marín (OVH Zimbra + Supabase)

El correo del dominio es **solo para Miha Casimiro Marín**: su buzón personal
es **`miha@miha.es`** (la única dirección @miha.es de la Agenda). No se crea
un buzón por cada registro: ninguna otra cuenta puede reservarlo ni
activarlo.

El buzón real lo crea y aloja **OVHcloud (Zimbra)**; la Agenda guarda su
estado en la tabla `profiles` y, desde la sección **Correo** (`/correo`)
de la cuenta de Miha, se activa y se entra al webmail.

Flujo:

1. La cuenta de Miha es la registrada con el nombre de estilista
   **«Miha Casimiro Marín»** (o sirve fijar en el servidor el secret
   `MIHA_MAILBOX_OWNER_EMAIL` con el correo exacto de su cuenta de Agenda;
   si se define, manda ese correo). En el registro, el campo Email viene
   relleno con **`miha@miha.es`** —sustituye al correo externo que tuviera
   la cuenta en la app—: con autoconfirmación activada en Supabase la
   cuenta entra directa; si tu proyecto pide confirmar el correo antes de
   entrar, crea primero el buzón en OVH (paso 1: cuenta `miha` en el slot
   gratuito) y confirma desde el webmail, o registra la cuenta con un
   correo externo y cambia luego su email de acceso cuando el buzón ya
   exista. La contraseña de la Agenda y la del buzón son distintas.
2. En **Correo** (solo visible útil para su cuenta), Miha crea la contraseña
   **propia del buzón** y pulsa «Activar mi correo @miha.es». La Edge
   Function `provision-mailbox` (claves de OVH solo en el servidor) comprueba
   que la sesión es la suya, busca el slot libre y crea la cuenta en OVH
   vía API v2 de Zimbra.
3. Con el buzón activo, el botón «Abrir mi correo en OVH» lleva al webmail
   oficial: <https://www.ovhcloud.com/es/mail/> (usuario =
   `miha@miha.es` + contraseña del buzón; OVH puede pedirla dos veces,
   primero en su webmail y después en Zimbra — es normal).

## Slot Zimbra

El dominio `miha.es` incluye **un único buzón Zimbra Starter gratuito**
(hay que activarlo en la ficha del dominio en OVH, ver paso 1). Ese slot
gratuito es precisamente el buzón personal de Miha. Si no hay ningún slot
libre, significa que está ocupado por otra cuenta antigua en OVHcloud: hay
que liberar/asignarlo a Miha (o añadir un slot Starter/Pro) — la página lo
muestra como estado `no_slots`, sin fallos silenciosos.

## Paso 0 — Delegación DNS publicada

El correo solo enruta si la delegación de `miha.es` está publicada en
RED.ES (verifica `dig miha.es NS @ns1.nic.es +norecurse`). La zona ya
trae los MX de OVH (`mx1/mx2/mx3.mail.ovh.net`); no los cambies.

## Paso 1 — Activar el Zimbra gratuito del dominio en OVH

1. En la consola de OVHcloud, abre la ficha del dominio **`miha.es`**.
2. Si aparece la tarjeta de activación de la cuenta Zimbra gratuita
   («Activate your free Zimbra account» / cuenta incluida con el dominio),
   actívala.
3. En **Web Cloud → Zimbra Mail**, comprueba que existe la plataforma y
   que el dominio `miha.es` está asociado; en **Cuentas de correo** debe
   verse el slot libre (sin cuenta asignada).

## Paso 2 — Tabla `profiles` en Supabase

En el **SQL Editor** de Supabase, ejecuta la sección
**«6. PERFIL Y BUZÓN PERSONAL @miha.es»** de
`frontend/src/lib/seed-schema.sql` (es idempotente: puedes volver a
ejecutarla entera). Crea la tabla con RLS. Ojo: el navegador solo tiene
permiso de **lectura** de su fila; las filas las crea/actualiza únicamente
la Edge Function con `service_role` tras comprobar la titularidad.

> Sin este paso, la página Correo de Miha muestra el aviso «Instalación
> pendiente».

## Paso 3 — Token de la API de OVH (solo servidor)

1. Crea el token en <https://eu.api.ovh.com/createToken/> con el mínimo
   de derechos para esta función (sustituye `{platformId}` por el id real
   si OVH te lo pide literal en el alta):
   - `GET /auth/time`
   - `GET /v2/zimbra/platform*`
   - `GET /v2/zimbra/platform/{platformId}/slot`
   - `GET /v2/zimbra/platform/{platformId}/account`
   - `POST /v2/zimbra/platform/{platformId}/account`
   - `PUT /v2/zimbra/platform/{platformId}/account/*`
2. Guarda los tres valores que devuelve OVH (Application Key, Application
   Secret y Consumer Key). Son **secretos**: nunca en el frontend, nunca
   en variables `VITE_*` de Vercel, nunca en el repo.
3. El `platformId` lo obtienes en la consola de OVH (Web Cloud → Zimbra)
   o dejándolo vacío si solo hay una plataforma (la función usa la única).

## Paso 4 — Secrets y despliegue en Supabase

Desde la raíz del repo (proyecto enlazado con `supabase link`):

```bash
supabase secrets set \
  OVH_APPLICATION_KEY="…" \
  OVH_APPLICATION_SECRET="…" \
  OVH_CONSUMER_KEY="…" \
  OVH_ZIMBRA_PLATFORM_ID="…"        # opcional si hay una sola plataforma
  MIHA_MAILBOX_OWNER_EMAIL="…"      # opcional y recomendado: correo exacto
                                    # de la cuenta de Agenda de Miha

supabase functions deploy provision-mailbox
```

`SUPABASE_URL`, `SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY` ya los
inyecta Supabase en las Edge Functions; no los dupliques. Comprueba que la
función queda con **verificación JWT activada** (es el defecto).

Alternativa sin CLI: en el dashboard de Supabase → *Edge Functions* →
crear/desplegar `provision-mailbox` subiendo
`supabase/functions/provision-mailbox/index.ts` y
`supabase/functions/_shared/mailbox.ts`, y añadir los secrets anteriores en
*Project Settings → Edge Functions* (o en la propia función).

## Paso 5 — Comprobar

1. Regístrate con `miha@miha.es` (viene prefijado en el formulario) y el
   nombre de estilista **«Miha Casimiro Marín»** —o entra con su cuenta ya
   existente si `MIHA_MAILBOX_OWNER_EMAIL` ya está definido con su correo—.
2. Entra en **Correo**: debe verse `miha@miha.es` pendiente de activar.
   (Con otra cuenta se ve «Solo para Miha Casimiro Marín».) Al abrir la
   página se sincroniza sola con OVH vía la Edge Function: si falta
   desplegarla o faltan los secrets de OVH, verás el aviso ámbar con el
   paso que falta, en vez de un fallo silencioso al activar.
3. Crea la contraseña del buzón (10–64 caracteres, mayúscula, minúscula,
   número y carácter especial, sin acentos; distinta de la de la Agenda) y
   pulsa «Activar mi correo @miha.es».
4. Cuando el estado pase a «✅ Buzón activo», abre el webmail y entra con
   `miha@miha.es` y esa contraseña.

## Estados del buzón

| Estado | Qué significa |
| --- | --- |
| `pending_activation` | Buzón de Miha previsto; falta activarlo en Correo. |
| `provisioning` | OVH está creando la cuenta; pulsa «Comprobar estado». |
| `ready` | Buzón activo: entra desde «Abrir mi correo en OVH». |
| `no_slots` | Sin slot libre: el gratuito de Miha está ocupado en OVH o hay que añadir uno. |
| `error` | Fallo guardado en `last_error` (sin secretos); reintenta tras corregirlo. |

## Seguridad

- El correo es solo de Miha: el navegador no muestra el formulario a otras
  cuentas y la Edge Function rechaza cualquier otra sesión (403
  `mailbox_restricted`) antes de tocar OVH o la base de datos.
- Las claves de OVH viven **solo en los secrets de la Edge Function**; el
  navegador nunca las recibe y el frontend no tiene ninguna `VITE_…` de OVH.
- La contraseña del buzón se envía una vez al activar/cambiarla, se usa
  contra OVH y **no se guarda** en Supabase ni en `localStorage`, ni se
  escribe en logs. Si Miha la pierde, puede cambiarla desde Correo estando
  registrada en la Agenda (eso no cambia su contraseña de la Agenda).
- La firma OVH es la oficial por petición (`$1$` + SHA1 con timestamp de
  `GET /auth/time`).
- Si un secreto se filtra, rota el token en OVH y actualiza los secrets.
- En modo demo (sin Supabase) no se crea ningún buzón real: solo se prevé
  la dirección de Miha en su cuenta demo.

## Datos para apps de correo (IMAP/SMTP)

- Usuario: `miha@miha.es`
- IMAP: `imap.mail.ovh.net` puerto 993 (SSL) · POP: `pop.mail.ovh.net` puerto 995
- SMTP: `smtp.mail.ovh.net` puerto 465 (SSL)
- Contraseña: la del buzón (no la de la Agenda)

## Problemas frecuentes

- **«Instalación pendiente» en Correo** → falta el paso 2 (tabla `profiles`).
- **«Servicio de correo aún no conectado»** (aviso ámbar en Correo) →
  falta el paso 4 (`supabase functions deploy provision-mailbox`) o algún
  secret de OVH del paso 3/4.
- **No llega la confirmación al registrarte con `miha@miha.es`** → todavía
  no existe el buzón en OVH: créalo primero en la consola (paso 1, cuenta
  `miha` en el slot gratuito) o registra la cuenta con un correo externo y
  cambia el email de acceso después.
- **«OVH aún no está configurado»** → falta algún secret del paso 3/4.
- **«El correo @miha.es es solo para Miha Casimiro Marín»** → la sesión no
  es la de Miha: entra con su cuenta (nombre «Miha Casimiro Marín») o define
  `MIHA_MAILBOX_OWNER_EMAIL` con el correo exacto de su cuenta de Agenda.
- **«varias plataformas Zimbra»** → define `OVH_ZIMBRA_PLATFORM_ID`.
- **`no_slots`** → el slot gratuito está ocupado por otra cuenta en OVH:
  libéralo/asígnalo a Miha en Web Cloud → Zimbra, o añade un slot
  Starter/Pro, y reintenta la activación.
- **La sesión no es válida** → vuelve a entrar en la Agenda; la función
  exige sesión activa.
- **Entra el correo pero nadie puede enviar/recibir desde fuera** →
  revisa que la delegación DNS de `miha.es` esté publicada (paso 0) y que
  los MX de la zona sigan siendo los de OVH.
