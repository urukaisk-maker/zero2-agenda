# Seguridad — Agenda Miha

Este documento describe el modelo de seguridad real de la app: qué protege,
qué **no** protege, y dónde reportar problemas. Está pensado para Miha (la
titular) y para cualquiera que revise el código.

## Modelo en una frase

100 % frontend (SPA) + Supabase. No hay servidor propio: la seguridad de los
datos descansa en **Row Level Security (RLS)** de Supabase y en el Auth de
Supabase. Todo lo demás (PIN, demo) es cosmético.

## Qué hay en el navegador (público por diseño)

- `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`: la anon key **es pública por
  diseño** (viaja en el JS). Es segura **solo si** las 17 tablas tienen RLS
  activado con políticas por usuario (`user_id = auth.uid()`), que es lo que
  define `frontend/src/lib/seed-schema.sql`. Si alguna tabla quedara sin RLS,
  cualquiera con la anon key podría leerla: no añadas tablas sin RLS.
- **Nunca** pongas aquí la `service_role` key ni secretos de servidor.

Acciones manuales pendientes en el Dashboard de Supabase (titular):

- Rotar la anon key si alguna vez se compartió fuera del repo/entorno.
- Confirmar Redirect URLs de Auth: `https://miha.es/**`,
  `https://www.miha.es/**` y `http://localhost:5173/**` en local.

## Clave del LLM (Miha IA)

- La API key de IA **no** va en variables `VITE_*`: Vite hornea esas variables
  en el JavaScript público y cualquiera podría extraer la clave.
- La usuaria puede pegar su clave en **Miha IA → Ajustes**; se guarda solo en
  el `localStorage` de su navegador y solo se envía a su servidor LLM.
- Sin clave propia, la app usa un motor local integrado. El respaldo gratuito
  de terceros (Pollinations) solo se usa tras **consentimiento explícito** la
  primera vez (la conversación completa saldría del navegador), y puede
  desactivarse borrando `miha_pollinations_optin` del localStorage.

## PIN visual (Diario y Klaxo-coins) — NO es seguridad

El bloqueo con PIN de 4 dígitos es **solo visual** (Opción A): oculta la
pantalla en ese navegador y guarda un hash del PIN en `localStorage`
(`lib/pinLock.js`). No cifra nada y no impide leer los datos desde Supabase o
desde el propio navegador. No hay ningún PIN compartido en el código.
Para protección real haría falta la Opción B: hash del PIN en servidor +
RLS/RPC de desbloqueo (pendiente de decidir por la titular).

## Modo demo

Sin Supabase configurado, en desarrollo (o con `VITE_DEMO_MODE=true`) la app
entra en modo demo: datos solo en `localStorage`, nunca en la nube. El banner
de aviso lo indica y ofrece reiniciar los datos demo. En producción sin
variables de Supabase el login queda bloqueado con un aviso explícito.

## Cabeceras y despliegue

- Headers de seguridad alineados en los tres despliegues: `vercel.json`
  (raíz, canónico), `frontend/nginx.conf` (Docker) — `X-Content-Type-Options:
  nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy:
  strict-origin-when-cross-origin`, `Permissions-Policy` restrictiva.
- `/` e `/index.html` y `/sw.js` con `Cache-Control: no-cache` en nginx;
  `/assets/*` con caché inmutable (nombres con hash).
- El service worker se versiona por hash de build (`/sw.js?v=<hash>`): cada
  despliegue invalida la caché anterior automáticamente.

## Superficies revisadas habitualmente

- HTML insertado en el DOM: siempre vía `textContent` o DOMPurify
  (`lib/sanitize.js`); nunca `innerHTML` con datos sin sanitizar.
- Restauración de backups: anti mass-assignment (`id` descartado, `user_id`
  forzado), deduplicación, caps de filas/tamaño y reintento por fila
  (`lib/backup.js`).
- Secretos en el repo: `.env.local` está fuera de git; `scripts/setup-env.sh`
  falla si faltan variables o hay placeholders.

## Reportar un problema

Abre un issue en el repositorio describiendo el problema (sin pegar claves ni
datos personales). Si es grave, escríbele primero a la titular sin detalles
explotables en el issue público.
