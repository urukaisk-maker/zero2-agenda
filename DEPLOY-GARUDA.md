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
Por eso `docker-compose.yml` las pasa como `build args`. Las credenciales van en el
`.env` (copiado desde `.env.example`): rellena `VITE_SUPABASE_URL` y
`VITE_SUPABASE_ANON_KEY` con los valores de tu proyecto **zero2-agenda** (Supabase
Dashboard → Project Settings → API). `scripts/deploy-garuda.sh` no trae ninguna
credencial embebida y **falla** si faltan; también las toma de `frontend/.env.local`
si están ahí. Si las cambias en `.env`, hay que **recompilar**:

```bash
docker compose up -d --build
```

> La `anon key` es **pública por diseño**: viaja en el bundle del navegador y el acceso real
> lo limitan las políticas **RLS** de las 17 tablas. Lo que **nunca** debe ir al repo ni al
> frontend es la `service_role` / `sb_secret_...`.

Sin esas variables la app arranca, pero el login queda bloqueado con el aviso
"Supabase no configurado" (no se crean usuarios falsos). Si quieres el modo
*offline* de demo (solo `localStorage`, sin nube), añade también
`VITE_DEMO_MODE=true` al build.

### Supabase ya verificado

El proyecto `zero2-agenda` está `ACTIVE_HEALTHY` en `eu-west-1` y ya tiene las **17 tablas**:

`events` · `diary_entries` · `time_capsules` · `missions` · `habits` · `recipes` · `meal_plan`
· `task_completion` · `transactions` · `goals` · `sleep` · `projects` · `lookbook_items`
· `salon_clients` · `salon_transactions` · `salon_stock` · `wishlist_trips`

El acceso es **solo con email y contraseña** (Google OAuth está desactivado a propósito).
En Supabase → *Authentication → URL Configuration* ya están dados de alta
`http://localhost`, `https://miha.es` y `https://*.vercel.app`.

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
2. Proveedor **Email** activo en *Authentication → Providers* (único método de acceso).

---

## Checklist post-despliegue

- [ ] `curl -I http://localhost` devuelve `200`
- [ ] La portada `/portada` carga con animaciones sakura
- [ ] Registro/login funciona (si usas Supabase, revisa Redirect URLs)
- [ ] `curl http://localhost:3001/api/categories` devuelve JSON
- [ ] `docker compose logs` sin errores repetidos

---

## 🩺 Solución de problemas

### «El daemon de Docker no responde»

El servicio no está corriendo (o tu usuario no está en el grupo `docker`). Diagnóstico:

```bash
systemctl status docker --no-pager        # ¿active (running)?
sudo journalctl -u docker -n 50 --no-pager  # por qué falló
sudo systemctl restart docker             # reintentar
docker info >/dev/null && echo "OK: daemon accesible"
```

Si `systemctl status` dice `active` pero `docker info` falla con *permission denied*,
es solo el grupo: ejecuta el script con `sudo bash scripts/deploy-garuda.sh`
o añade tu usuario y reinicia la sesión:

```bash
sudo usermod -aG docker "$USER"   # luego cierra sesión y vuelve a entrar
```

En Garuda, si el daemon no arranca por conflicto de firewall (`iptables`/`nftables`),
prueba `sudo pacman -S --needed iptables-nft` y `sudo systemctl restart docker`.

### «bind: address already in use» (puerto 80 ocupado)

Suele ser Apache/nginx del sistema. O lo paras, o cambias el puerto:

```bash
echo "HTTP_PORT=8080" >> .env
docker compose up -d
# ahora en http://localhost:8080
```

### La app abre pero no guarda nada / no hay login

El frontend se compiló sin credenciales de Supabase:

```bash
grep VITE_SUPABASE .env            # deben tener valores reales
docker compose up -d --build       # recompilar (Vite las hornea en build)
```

### Empezar de cero

```bash
docker compose down -v
rm -f .env
bash scripts/deploy-garuda.sh
```

### Inicio de sesión

El acceso es por **email + contraseña** (`mailer_autoconfirm: true`, así que no hay que
confirmar el correo). El antiguo botón «Continuar con Google» se ha retirado de la UI
y el proveedor está desactivado en Supabase.

Para eventos puntuales sigue habiendo botón **📅** que abre Google Calendar con el evento
rellenado (enlace público, sin OAuth) e **Importar/Exportar `.ics`**.

### Comprobación rápida (un solo comando)

```bash
bash scripts/check-deploy.sh
```

Revisa de golpe: contenedores en marcha, web `200`, proxy `/api`, credenciales de Supabase
dentro del bundle y la URL para entrar desde el móvil.

### Comprobar a mano que Supabase está en el build

Las `VITE_*` van al **JS del bundle**, no al `index.html`. Por eso esto **no** sirve:

```bash
curl -s http://localhost | grep gjmuqbyervryfnobrkpx   # ✘ index.html nunca lo contiene
```

Lo correcto (localiza el chunk y busca dentro):

```bash
chunk=$(curl -s http://localhost | grep -o 'assets/[^"]*\.js' | head -1)
curl -s "http://localhost/$chunk" | grep -o 'gjmuqbyervryfnobrkpx' | head -1
```

O directamente dentro del contenedor:

```bash
sudo docker compose exec frontend grep -rl gjmuqbyervryfnobrkpx /usr/share/nginx/html/assets
```
