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
- Dominio local:          `http://miha.es` (tras el paso de hosts de abajo)
- Sin backend propio: la app es 100 % Supabase (el antiguo backend se retiró).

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
`http://localhost`, `https://miha.es` y `https://*.vercel.app`. Para el
Garuda en casa añade también `http://miha.es/**`,
`https://miha.es/**`, `http://www.miha.es/**` y
`https://www.miha.es/**`.

### Comandos útiles

| Acción | Comando |
| :--- | :--- |
| Ver estado | `docker compose ps` |
| Logs en vivo | `docker compose logs -f` |
| Parar | `docker compose down` |
| Parar y borrar volúmenes | `docker compose down -v` |

### Dominio `miha.es` en el Garuda de casa

Dos modos (el script lo resume todo):

```bash
bash scripts/setup-miha-domain.sh          # ver el plan y los registros DNS
bash scripts/setup-miha-domain.sh --check  # comprobar hosts/DNS/web
```

**A) Local / tu red (sin tocar el DNS público).** La web queda en el puerto
`HTTP_PORT` (80 por defecto) y este mismo Garuda resuelve `miha.es` a sí
mismo vía `/etc/hosts`:

```bash
bash scripts/deploy-garuda.sh                       # levanta la web
bash scripts/setup-miha-domain.sh --hosts         # /etc/hosts -> 127.0.0.1
# abre http://miha.es
```

Para abrirlo desde el móvil u otros equipos de casa, añade en sus
`/etc/hosts` (o en el DNS del router) `<IP-LAN-DE-GARUDA> miha.es
www.miha.es`.

**B) Público por internet, con HTTPS automático (Caddy).**

1. En **OVH → zona DNS de `miha.es`**, cambia el registro `A` del apex
   (`@`) a tu IP pública (TTL 3600) y el `www` a `CNAME miha.es.` —sin tocar
   los MX—. Tu IP pública: `curl -fsS https://ifconfig.me`.
   > ⚠️ Hoy `miha.es` apunta a Vercel (`@ A 76.76.21.21`, `www` CNAME a
   > Vercel). Al cambiar el DNS, la web pública deja Vercel y pasa a este
   > Garuda: hazlo solo con el modo público ya probado en local.
2. En el **router**, redirige TCP **80 y 443** a la IP LAN de Garuda (mejor
   con IP fija reservada para Garuda en el router).
3. Libera el 80/443 para Caddy en el `.env` y levanta el perfil público:

   ```bash
   grep -q '^HTTP_PORT=' .env && sed -i 's/^HTTP_PORT=.*/HTTP_PORT=8081/' .env || echo 'HTTP_PORT=8081' >> .env
   sudo docker compose --profile public up -d --build
   # abre https://miha.es (Caddy emite el certificado solo)
   ```

> Si tu operadora usa CG-NAT (IP pública `100.64.x.x` en el router), el
> modo B no llegará desde fuera: usa el modo A en casa, o un túnel tipo
> Cloudflare Tunnel / Tailscale Funnel apuntando a este mismo Garuda.

---

## 2. Node.js directo (sin Docker)

```bash
# Node 20+ (Garuda suele traer Node instalado; si no):
sudo pacman -S --needed nodejs npm

cd frontend
npm install
bash ../scripts/setup-env.sh        # crea .env.local con Supabase
npm run dev                         # http://localhost:5173
```

> Sin backend propio: la app es 100 % Supabase (ver `DEAD_CODE.md`).

Producción sin Docker (servir el build estático):

```bash
cd frontend && npm run build        # genera frontend/dist
# sirve dist con cualquier servidor estático, p.ej.:
npx serve -s dist -l 3000
```

> En modo público, Caddy (perfil `public`, ver arriba) hace de reverse
> proxy HTTPS delante del nginx del frontend.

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
- [ ] `bash scripts/setup-miha-domain.sh --check` resuelve y responde
- [ ] `curl -I https://miha.es` devuelve `200` (solo modo público)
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
