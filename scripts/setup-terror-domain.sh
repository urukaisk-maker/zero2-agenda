#!/usr/bin/env bash
# Deprecado: el dominio correcto es miha.es. Este wrapper conserva el comando
# antiguo delegando en setup-miha-domain.sh (p. ej. por si quedó en el historial).
echo "Aviso: usa scripts/setup-miha-domain.sh (el dominio es miha.es)." >&2
exec bash "$(dirname "${BASH_SOURCE[0]}")/setup-miha-domain.sh" "$@"
