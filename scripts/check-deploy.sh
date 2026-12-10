#!/usr/bin/env bash
# Comprobación rápida del despliegue de Agenda Miha.
# Uso:  bash scripts/check-deploy.sh
set -uo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

ok()   { printf '\033[1;32m✔\033[0m %s\n' "$*"; }
bad()  { printf '\033[1;31m✘\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m!\033[0m %s\n' "$*"; }
info() { printf '\033[1;35m▸\033[0m %s\n' "$*"; }

# --- Docker (con fallback a sudo) ---
DOCKER="docker"
if ! docker info >/dev/null 2>&1; then
  if sudo -n true 2>/dev/null || sudo -v 2>/dev/null; then DOCKER="sudo docker"; fi
fi
if ! $DOCKER compose ps >/dev/null 2>&1; then
  bad "No puedo hablar con docker compose en este directorio."
  exit 1
fi

# --- Puertos y URL ---
port=$(grep -s '^HTTP_PORT=' .env | cut -d= -f2- || true)
port=${port:-80}
base="http://localhost:${port}"
[ "$port" = "80" ] && base="http://localhost"

info "Comprobando despliegue en $base"

# --- 1. Contenedores ---
running=$($DOCKER compose ps --services --filter status=running 2>/dev/null | sort | tr '\n' ' ')
for svc in backend frontend; do
  case " $running " in
    *" $svc "*) ok "Contenedor '$svc' en marcha" ;;
    *) bad "Contenedor '$svc' no está corriendo" ;;
  esac
done

# --- 2. Web ---
code=$(curl -s -o /dev/null -w '%{http_code}' "$base/" || true)
[ "$code" = "200" ] && ok "Web responde 200" || bad "Web devuelve $code"

# --- 3. Proxy de API ---
api=$(curl -s -o /dev/null -w '%{http_code}' "$base/api/categories" || true)
[ "$api" = "200" ] && ok "Proxy /api → backend (200)" || bad "Proxy /api devuelve $api"

# --- 4. Supabase dentro del bundle (en el JS, no en el HTML) ---
sb_url=$(grep -s '^VITE_SUPABASE_URL=' .env | cut -d= -f2- || true)
if [ -n "${sb_url:-}" ]; then
  ref=$(printf '%s' "$sb_url" | sed -E 's|https://([^.]+)\.supabase\.co.*|\1|')
  found=""
  if $DOCKER compose exec -T frontend grep -rq "$ref" /usr/share/nginx/html/assets 2>/dev/null; then
    found=1
  else
    chunk=$(curl -s "$base/" | grep -o 'assets/[^"]*\.js' | head -1 || true)
    if [ -n "${chunk:-}" ]; then
      curl -s "$base/$chunk" | grep -q "$ref" && found=1
    fi
  fi
  if [ -n "$found" ]; then
    ok "Credenciales de Supabase dentro del build ($ref)"
  else
    bad "El build NO lleva Supabase → la app corre en modo local (sin login/nube)"
    echo "     Recompila:  $DOCKER compose build --no-cache frontend && $DOCKER compose up -d"
  fi
else
  warn "VITE_SUPABASE_URL vacío en .env → modo solo local"
fi

# --- 5. Acceso desde la red local ---
ip=$(ip -4 addr show 2>/dev/null | grep -oP 'inet \K(192\.168|10)\.[0-9.]+' | head -1 || true)
if [ -n "${ip:-}" ]; then
  ok "Desde el móvil (misma WiFi): http://${ip}${port:+:$port}"
  warn "Para que el login funcione ahí, añade esa URL a los Redirect URLs de Supabase."
else
  warn "No he detectado IP de red local."
fi

echo
info "Logs en vivo:  $DOCKER compose logs -f"
