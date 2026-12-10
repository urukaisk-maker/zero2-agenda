#!/usr/bin/env bash
# Crea frontend/.env.local para desarrollo local (proyecto Supabase zero2-agenda).
# Uso: bash scripts/setup-env.sh   (idempotente, se puede ejecutar las veces que quieras)
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../frontend"

printf 'VITE_SUPABASE_URL=%s\nVITE_SUPABASE_ANON_KEY=%s\n' \
  'https://gjmuqbyervryfnobrkpx.supabase.co' \
  'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdqbXVxYnllcnZyeWZub2Jya3B4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzOTkyOTMsImV4cCI6MjExMTk3NTI5M30.5eSq4lzyMSJtPrOhkxR7_KW0_zYbMKA98mPF0tcXqso' \
  > .env.local

echo "✅ .env.local creado en: $(pwd)/.env.local"
awk '{print "   linea " NR ": " length($0) " caracteres"}' .env.local
echo "   (esperado: linea 1 = 58, linea 2 = 231)"
