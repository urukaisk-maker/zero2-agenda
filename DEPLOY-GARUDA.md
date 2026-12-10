# 🐟 Despliegue en Garuda Linux (Arch)

Guía rápida para desplegar **Agenda Miha** recién instalado Garuda Linux.
Hay tres caminos; empieza por el **1** (el más simple y ya probado en este repo).

---

## 1. Docker Compose (recomendado)

```bash
# 1) Docker (si ya lo tienes, pacman lo omitirá)
sudo pacman -S --needed docker docker-compose
sudo systemctl enable --now docker

# 2) Clonar el repositorio (¡esto es lo que faltaba si ves "El directorio no existe"!)
cd ~
git clone https://github.com/urukaisk-maker/zero2-agenda.git
cd zero2-agenda

# 3) Desplegar
bash scripts/deploy-garuda.sh      # crea .env, compila y levanta todo
```

> **Grupo `docker`:** si acabas de instalarlo, tu usuario aún no pertenece al grupo
> `docker` y `docker` pediría `sudo`. No hace falta cerrar sesión: el script detecta
> esta situación y usa `sudo` automáticamente. Para no volver a necesitarlo:
> `sudo usermod -aG docker "$USER"` y vuelve a iniciar sesión.

- Frontend (nginx + SPA): `http://localhost` (o el puerto de `HTTP_PORT` en `.env`)
- Backend Express:        `http://localhost:3001` (la web lo llama vía `/api`)

### ⚠️ Importante: variables de Supabase

Vite **hornea** las variables `VITE_*` en el momento del **build**, no al arrancar el contenedor.
Por eso `docker-compose.yml` las pasa como `build args`. `scripts/deploy-garuda.sh` rellena
el `.env` con las credenciales públicas del proyecto **zero2-agenda** (`gjmuqbyervryfnobrkpx`).
Si las cambias en `.env`, hay que **recompilar**:

```bash
docker compose up -d --build
```

> La `anon key` es **pública por diseño**: viaja en el bundle del navegador y el acceso real
> lo limitan las políticas **RLS** de las 17 tablas. Lo que **nunca** debe ir al repo ni al
> frontend es la `service_role` / `sb_secret_...`.

Sin esas variables la app arranca igual, pero en modo *offline* (solo `localStorage`,
sin cuenta ni sincronización en la nube).

### Supabase ya verificado

El proyecto `zero2-agenda` está `ACTIVE_HEALTHY` en `eu-west-1` y ya tiene las **17 tablas**:

`events` · `diary_entries` · `time_capsules` · `missions` · `habits` · `recipes` · `meal_plan`
· `task_completion` · `transactions` · `goals` · `sleep` · `projects` · `lookbook_items`
· `salon_clients` · `salon_transactions` · `salon_stock` · `wishlist_trips`

Solo queda, en Supabase → *Authentication → URL Configuration*, añadir
`http://localhost` (y tu IP de LAN, p. ej. `http://192.168.1.50`) a `Site URL` / `Redirect URLs`
para que funcionen registro y login con Google.

### Comandos útiles

| Acción | Comando |
| :--- | :--- |
| Ver estado | `docker compose ps` |
| Logs en vivo | `docker compose logs -f` |
| Parar | `docker compose down` |
| Parar y borrar datos del backend | `docker compose down -v && rm -rf backend/data` |

---

## 2. Node.js directo (sin Docker)

```bash
# Node 20+ (Garuda suele traer Node instalado; si no):
sudo pacman -S --needed nodejs npm

cd frontend
npm install
bash ../scripts/setup-env.sh        # crea .env.local con Supabase
npm run dev                         # http://localhost:5173

# Backend opcional (otra terminal)
cd backend && npm install && npm start   # http://localhost:3001
```

Producción sin Docker (servir el build estático):

```bash
cd frontend && npm run build        # genera frontend/dist
# sirve dist con cualquier servidor estático, p.ej.:
npx serve -s dist -l 3000
```

> Para servir `dist` **y** el backend juntos necesitas un reverse proxy
> (ver `frontend/nginx.conf`, que ya resuelve `/api` → `zero2-backend:3001`).

---

## 3. Vercel (dominio público `miha.es`)

El repo ya trae `vercel.json` en la raíz. Solo:

1. Importa el repo en Vercel.
2. Añade en *Settings → Environment Variables*: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`.
3. En Supabase → *Authentication → URL Configuration*, añade el dominio en `Site URL` y `Redirect URLs`.

---

## Supabase

1. Ejecuta `frontend/src/lib/seed-schema.sql` en el **SQL Editor** del proyecto (crea 17 tablas con RLS).
2. Email + Google OAuth en *Authentication → Providers*.

---

## Checklist post-despliegue

- [ ] `curl -I http://localhost` devuelve `200`
- [ ] La portada `/portada` carga con animaciones sakura
- [ ] Registro/login funciona (si usas Supabase, revisa Redirect URLs)
- [ ] `curl http://localhost:3001/api/categories` devuelve JSON
- [ ] `docker compose logs` sin errores repetidos
