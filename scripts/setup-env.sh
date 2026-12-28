#!/usr/bin/env bash
# Crea frontend/.env.local para desarrollo local (proyecto Supabase zero2-agenda).
# Uso: bash scripts/setup-env.sh   (idempotente, se puede ejecutar las veces que quieras)
#
# Las credenciales NO están en el repo: se toman, por este orden, de
#  1. las variables de entorno VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
#  2. un .env en la raíz del repo con esas dos variables ya rellenadas
# Si no hay valores válidos en ninguno de los dos sitios, el script falla
# sin tocar el .env.local existente.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT/frontend"

read_env_var() {
  # $1 = nombre, $2 = fichero; imprime el valor (vacío si no está)
  grep -s "^$1=" "$2" | tail -1 | cut -d= -f2- || true
}

is_placeholder() {
  case "$1" in
    ''|tu_supabase_anon_key|tu-anon-key-aqui|https://tu-proyecto.supabase.co|https://your-project.supabase.co) return 0 ;;
    *) return 1 ;;
  esac
}

URL="${VITE_SUPABASE_URL:-}"
KEY="${VITE_SUPABASE_ANON_KEY:-}"
if is_placeholder "${URL:-}"; then URL="$(read_env_var VITE_SUPABASE_URL "$ROOT/.env")"; fi
if is_placeholder "${KEY:-}"; then KEY="$(read_env_var VITE_SUPABASE_ANON_KEY "$ROOT/.env")"; fi

if is_placeholder "${URL:-}" || is_placeholder "${KEY:-}"; then
  cat >&2 <<'EOF'
✖ Faltan las credenciales de Supabase (no están en el repositorio).

Obtén los valores en Supabase Dashboard → Project Settings → API y
exporta las variables antes de ejecutar este script, por ejemplo:

  export VITE_SUPABASE_URL=https://<tu-ref>.supabase.co
  export VITE_SUPABASE_ANON_KEY='<tu anon key>'
  bash scripts/setup-env.sh

(o rellena VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en el .env de la raíz)

No se ha tocado frontend/.env.local.
EOF
  exit 1
fi

# Escritura restringida: el fichero contiene una credencial.
( umask 077 && printf 'VITE_SUPABASE_URL=%s\nVITE_SUPABASE_ANON_KEY=%s\n' "$URL" "$KEY" > .env.local )

echo "✅ .env.local creado en: $(pwd)/.env.local"
echo "   VITE_SUPABASE_URL=https://***.supabase.co (oculto)"
