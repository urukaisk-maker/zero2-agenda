# Contribuir — Agenda Miha

Guía rápida para desarrollar en este repo (en español siempre que se escriba
para la usuaria: UI, mensajes y documentación).

## Puesta en marcha

```bash
cd frontend
npm install
cp .env.example .env.local   # rellena URL y anon key de tu Supabase
npm run dev                  # http://localhost:5173
```

El esquema de base de datos vive en `frontend/src/lib/seed-schema.sql`
(idempotente; ejecútalo en el SQL Editor de Supabase para proyectos nuevos).

## Comandos

| Comando | Qué hace |
| :--- | :--- |
| `npm run dev` | Servidor de desarrollo Vite |
| `npm test` | Tests (Vitest) |
| `npm run test:coverage` | Tests + cobertura v8 con umbrales ratchet |
| `npm run lint` | ESLint (errores bloquean CI; warnings no) |
| `npm run build` | Build de producción |
| `npx prettier --write <archivos>` | Formatea **solo los archivos tocados** |

## Antes de abrir un PR

1. `npm run lint` sin errores (los warnings legacy se irán reduciendo; no
   añadas nuevos errores).
2. `npm test` en verde. Si tocas `src/lib/` o un hook, añade/actualiza tests:
   la cobertura tiene umbrales que **suben** con el tiempo, nunca bajan.
3. `npm run build` correcto.
4. Formatea con Prettier **únicamente los archivos que hayas tocado**. No
   reformatees el repo entero en un commit: el diff debe contar un cambio.

## Convenciones

- **Un commit/PR por tarea**, mensaje: `fix(area): descripción` o
  `feat(area): descripción` (p. ej. `fix(backup): …`). No mezclar tareas.
- Nunca pushear directo a `main`: siempre PR. Nunca commitees secretos:
  `.env.local` fuera de git; la anon key va solo en variables de entorno.
- **Prohibido** `VITE_LLM_API_KEY` o cualquier secreto en variables `VITE_*`:
  Vite las hornea en el JS público. La clave de IA vive en el navegador
  (Ajustes de Miha IA), ver `SECURITY.md`.
- HTML dinámico: `textContent` o DOMPurify (`lib/sanitize.js`), jamás
  `innerHTML` sin sanitizar.
- Si eliminas código, anótalo en [`DEAD_CODE.md`](DEAD_CODE.md) con el motivo.
- Los comentarios y textos visibles van en español.

## Dónde va cada cosa

- Lógica pura y testeable → `frontend/src/lib/` (con su `.test.js` al lado).
- Estado global → `frontend/src/contexts/` (Auth, Música).
- Páginas → `frontend/src/pages/`; componentes reutilizables → `src/components/`.
- Ver [`ARCHITECTURE.md`](ARCHITECTURE.md) para el mapa completo.
