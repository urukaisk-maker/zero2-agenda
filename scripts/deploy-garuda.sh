#!/usr/bin/env bash
# Despliegue de Agenda Miha en Garuda Linux (Arch) con Docker Compose.
# Uso:  bash scripts/deploy-garuda.sh
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

log() { printf '\033[1;35m▸ %s\033[0m\n' "$*"; }
ok()  { printf '\033[1;32m✔ %s\033[0m\n' "$*"; }
warn(){ printf '\033[1;33m! %s\033[0m\n' "$*"; }

# 1. Docker
if ! command -v docker >/dev/null 2>&1; then
  warn "Docker no está instalado."
  echo "  Instálalo con:  sudo pacman -S --needed docker docker-compose"
  echo "  y actívalo con: sudo systemctl enable --now docker"
  exit 1
fi
if ! docker info >/dev/null 2>&1; then
  warn "El daemon de Docker no responde."
  echo "  Arranca el servicio: sudo systemctl enable --now docker"
  echo "  (o añade tu usuario al grupo: sudo usermod -aG docker $USER  → cierra sesión y vuelve a entrar)"
  exit 1
fi
ok "Docker disponible"

# 2. Archivo .env
if [ ! -f .env ]; then
  log "Creando .env desde .env.example"
  cp .env.example .env
  if [ -f frontend/.env.local ]; then
    url=$(grep '^VITE_SUPABASE_URL=' frontend/.env.local | cut -d= -f2- || true)
    key=$(grep '^VITE_SUPABASE_ANON_KEY=' frontend/.env.local | cut -d= -f2- || true)
    [ -n "${url:-}" ] && sed -i "s|^VITE_SUPABASE_URL=.*|VITE_SUPABASE_URL=$url|" .env
    [ -n "${key:-}" ] && sed -i "s|^VITE_SUPABASE_ANON_KEY=.*|VITE_SUPABASE_ANON_KEY=$key|" .env
  fi
  if grep -q '^JWT_SECRET=cambia' .env; then
    secret=$(head -c 48 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 48)
    sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$secret|" .env
  fi
  warn "Revisa .env (sobre todo VITE_SUPABASE_ANON_KEY) antes de continuar."
else
  ok ".env ya existe"
fi

# 3. Build + arranque
log "Compilando imágenes (la primera vez tarda unos minutos)..."
docker compose build

log "Levantando servicios..."
docker compose up -d

# 4. Estado
sleep 3
docker compose ps
port=$(grep '^HTTP_PORT=' .env | cut -d= -f2- || echo 80)
echo
ok "Listo. Abre: http://localhost:${port:-80}"
echo "   Logs:      docker compose logs -f"
echo "   Parar:     docker compose down"
echo "   Rebuild:   docker compose up -d --build"
