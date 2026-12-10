#!/usr/bin/env bash
# Despliegue de Agenda Miha en Garuda Linux (Arch) con Docker Compose.
# Uso:  bash scripts/deploy-garuda.sh
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

log() { printf '\033[1;35m▸ %s\033[0m\n' "$*"; }
ok()  { printf '\033[1;32m✔ %s\033[0m\n' "$*"; }
warn(){ printf '\033[1;33m! %s\033[0m\n' "$*"; }
die() { printf '\033[1;31m✖ %s\033[0m\n' "$*"; exit 1; }

# Credenciales públicas del proyecto Supabase "zero2-agenda".
# La anon key es pública por diseño (va en el bundle del navegador); el acceso
# real lo controlan las políticas RLS de las 17 tablas.
SB_URL_DEFAULT='https://gjmuqbyervryfnobrkpx.supabase.co'
SB_ANON_DEFAULT='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdqbXVxYnllcnZyeWZub2Jya3B4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzOTkyOTMsImV4cCI6MjExMTk3NTI5M30.5eSq4lzyMSJtPrOhkxR7_KW0_zYbMKA98mPF0tcXqso'

[ -f docker-compose.yml ] || die "Ejecuta este script desde el repo clonado: ~/zero2-agenda"

# ---------- 1. Docker ----------
if ! command -v docker >/dev/null 2>&1; then
  warn "Docker no está instalado."
  echo "  Instálalo con:  sudo pacman -S --needed docker docker-compose"
  echo "  y actívalo con: sudo systemctl enable --now docker"
  exit 1
fi

# Si el usuario no está en el grupo docker (habitual justo tras instalarlo),
# se usa sudo automáticamente en vez de obligar a cerrar sesión.
DOCKER="docker"
if ! docker info >/dev/null 2>&1; then
  if sudo -n true 2>/dev/null || sudo -v 2>/dev/null; then
    warn "Usando 'sudo' para Docker (tu usuario aún no está en el grupo 'docker')."
    warn "Para evitarlo en el futuro: sudo usermod -aG docker \$USER  → cierra sesión y entra de nuevo."
    DOCKER="sudo docker"
  else
    die "El daemon de Docker no responde. Prueba: sudo systemctl enable --now docker"
  fi
fi
$DOCKER compose version >/dev/null 2>&1 || die "Falta 'docker compose'. Instala: sudo pacman -S docker-compose"
ok "Docker disponible ($($DOCKER --version | cut -d, -f1))"

# ---------- 2. Archivo .env ----------
if [ ! -f .env ]; then
  log "Creando .env a partir de .env.example"
  cp .env.example .env
fi

# Rellena Supabase si sigue con el placeholder (o viene de frontend/.env.local)
url=$(grep -s '^VITE_SUPABASE_URL=' frontend/.env.local | cut -d= -f2- || true)
key=$(grep -s '^VITE_SUPABASE_ANON_KEY=' frontend/.env.local | cut -d= -f2- || true)
[ -n "${url:-}" ] && grep -q 'VITE_SUPABASE_URL=' .env && sed -i "s|^VITE_SUPABASE_URL=.*|VITE_SUPABASE_URL=$url|" .env
[ -n "${key:-}" ] && grep -q 'VITE_SUPABASE_ANON_KEY=' .env && sed -i "s|^VITE_SUPABASE_ANON_KEY=.*|VITE_SUPABASE_ANON_KEY=$key|" .env

if grep -qE '^VITE_SUPABASE_URL=(|https://tu-proyecto\.supabase\.co)$' .env; then
  sed -i "s|^VITE_SUPABASE_URL=.*|VITE_SUPABASE_URL=$SB_URL_DEFAULT|" .env
fi
if grep -qE '^VITE_SUPABASE_ANON_KEY=(|tu_supabase_anon_key|tu-anon-key-aqui)$' .env; then
  sed -i "s|^VITE_SUPABASE_ANON_KEY=.*|VITE_SUPABASE_ANON_KEY=$SB_ANON_DEFAULT|" .env
fi

JWT=$(grep -s '^JWT_SECRET=' .env | cut -d= -f2- || true)
if [ -z "${JWT:-}" ] || printf '%s' "$JWT" | grep -q '^cambia'; then
  secret=$(head -c 96 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 48)
  grep -q '^JWT_SECRET=' .env \
    && sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$secret|" .env \
    || echo "JWT_SECRET=$secret" >> .env
  log "JWT_SECRET aleatorio generado"
fi

port=$(grep -s '^HTTP_PORT=' .env | cut -d= -f2- || true)
port=${port:-80}
ok "Configuración lista (.env) · puerto público: $port"
grep -q 'supabase.co' .env && ok "Supabase configurado: $(grep '^VITE_SUPABASE_URL=' .env | cut -d= -f2-)" \
  || warn "Sin VITE_SUPABASE_URL: la app arrancará en modo local (solo navegador)."

# ---------- 3. Build + arranque ----------
log "Compilando imágenes (la primera vez tarda unos minutos)..."
$DOCKER compose build

log "Levantando servicios..."
$DOCKER compose up -d

# ---------- 4. Verificación ----------
log "Esperando a que responda la web..."
for i in $(seq 1 30); do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:${port}/" || true)
  [ "$code" = "200" ] && break
  sleep 1
done

echo
$DOCKER compose ps
echo
if [ "$code" = "200" ]; then
  ok "Web respondiendo en http://localhost:${port}"
else
  warn "La web aún no responde en http://localhost:${port} (revisa: $DOCKER compose logs)"
fi
api=$(curl -s -o /dev/null -w '%{http_code}' "http://localhost:${port}/api/categories" || true)
[ "$api" = "200" ] && ok "Proxy de API funcionando (/api → backend)" \
  || warn "La API devolvió $api (mira: $DOCKER compose logs backend)"

# Comprueba que el bundle servido lleva las credenciales de Supabase.
# (Vite las hornea en build: si faltaban, la app arranca sin nube.)
sb_url=$(grep -s '^VITE_SUPABASE_URL=' .env | cut -d= -f2- || true)
if [ -n "${sb_url:-}" ]; then
  ref=$(printf '%s' "$sb_url" | sed -E 's|https://([^.]+)\.supabase\.co.*|\1|')
  # Las variables VITE_* acaban en el JS del bundle, NO en index.html:
  # hay que localizar el chunk que referencia el index y buscar dentro.
  index_html=$(curl -s "http://localhost:${port}/" || true)
  chunk=$(printf '%s' "$index_html" | grep -o 'assets/[^"]*\.js' | head -1 || true)
  found=""
  if [ -n "${chunk:-}" ]; then
    curl -s "http://localhost:${port}/${chunk}" | grep -q "$ref" && found=1
  fi
  # Fallback: buscar directamente en los ficheros del contenedor nginx
  [ -z "$found" ] && $DOCKER compose exec -T frontend sh -c "grep -rq '$ref' /usr/share/nginx/html/assets" 2>/dev/null && found=1

  if [ -n "$found" ]; then
    ok "Supabase incrustado en el build ($ref)"
  else
    warn "El bundle NO contiene las credenciales de Supabase → modo local (sin login/nube)."
    echo "     Solución:  $DOCKER compose build --no-cache frontend && $DOCKER compose up -d"
  fi
else
  warn "VITE_SUPABASE_URL vacío en .env: la app funcionará solo en local (localStorage)."
fi

cat <<EOF

  🌸 Agenda Miha desplegada

     Abrir:        http://localhost:${port}
     Logs:         $DOCKER compose logs -f
     Parar:        $DOCKER compose down
     Recompilar:   $DOCKER compose up -d --build
     Cambiar puerto: edita HTTP_PORT en .env y reinicia

EOF
