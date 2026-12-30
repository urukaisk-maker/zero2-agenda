#!/usr/bin/env bash
# Dominio miha.es para el despliegue local en Garuda.
#
# Uso:
#   bash scripts/setup-miha-domain.sh              # ver plan + registros DNS
#   bash scripts/setup-miha-domain.sh --hosts      # apuntar el dominio a 127.0.0.1 en /etc/hosts
#   bash scripts/setup-miha-domain.sh --hosts --dry-run
#   bash scripts/setup-miha-domain.sh --check      # comprobar hosts/DNS/web
#
# Dos modos:
#  - Local/LAN: --hosts hace que ESTE equipo resuelva miha.es a
#    127.0.0.1 y la web se abre en http://miha.es (puerto 80 del
#    contenedor frontend). Para el móvil/otros equipos: misma entrada en sus
#    hosts, o DNS local del router.
#  - Público: cambia en la zona OVH de miha.es el A `@` -> IP pública
#    de esta máquina, abre/redirige 80 y 443 del router hacia Garuda y
#    levanta el perfil public (Caddy + HTTPS automático):
#        echo 'HTTP_PORT=8081' >> .env
#        docker compose --profile public up -d --build
set -euo pipefail

DOMAIN="miha.es"
WWW="www.${DOMAIN}"
MARKER="# zero2-agenda miha.es"

DRY_RUN=0
MODE="plan"
for arg in "$@"; do
  case "$arg" in
    --hosts) MODE="hosts" ;;
    --check) MODE="check" ;;
    --dry-run) DRY_RUN=1 ;;
    -h|--help)
      sed -n '2,20p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *) echo "Opción no reconocida: $arg (usa --hosts, --check o --dry-run)" >&2; exit 2 ;;
  esac
done

run() {
  if [ "$DRY_RUN" = "1" ]; then
    printf '[dry-run] %s\n' "$*"
  else
    eval "$*"
  fi
}

sudo_cmd() {
  if [ "$(id -u)" = "0" ]; then echo ""; else echo "sudo "; fi
}

print_plan() {
  cat <<EOF
Dominio: ${DOMAIN} (+ ${WWW})

A) SOLO EN LOCAL / TU RED (sin tocar DNS público):
   1) bash scripts/deploy-garuda.sh
   2) bash scripts/setup-miha-domain.sh --hosts
   3) Abre http://${DOMAIN}
   En otros dispositivos de tu casa: añade en su /etc/hosts (o en el DNS del
   router)  ->  <IP-LAN-DE-GARUDA>  ${DOMAIN} ${WWW}
   y entra por http://${DOMAIN} (si HTTP_PORT=80; si cambiaste el puerto,
   añade :PUERTO).

B) PÚBLICO POR INTERNET (HTTPS con Caddy):
   1) En OVH -> zona DNS miha.es, cambia el A del apex (@) a tu IP pública
      y el www a CNAME miha.es. (OJO: hoy miha.es apunta a Vercel; al cambiar
      el DNS, la web pública pasará a este Garuda. No toques los MX.)
        A             @               <IP-PÚBLICA-DE-ESTA-MÁQUINA>   TTL 3600
        CNAME         www             miha.es.
      Tu IP pública: ejecútalo tú con:  curl -fsS https://ifconfig.me
   2) Router: redirige TCP 80 y 443 a la IP LAN de Garuda (reserva IP fija a
      Garuda en el router si puedes).
   3) En .env pon HTTP_PORT=8081 (para que Caddy ocupe 80/443):
        grep -q '^HTTP_PORT=' .env && sed -i 's/^HTTP_PORT=.*/HTTP_PORT=8081/' .env \\
          || echo 'HTTP_PORT=8081' >> .env
   4) docker compose --profile public up -d --build
   5) Abre https://${DOMAIN} (Caddy emite el certificado solo).

Supabase (Authentication -> URL Configuration), añade como Redirect URLs:
   http://${DOMAIN}/**
   https://${DOMAIN}/**
   http://${WWW}/**
   https://${WWW}/**
EOF
}

apply_hosts() {
  local sudo_prefix
  sudo_prefix="$(sudo_cmd)"
  echo "Apuntando ${DOMAIN} a 127.0.0.1 en /etc/hosts ..."
  if [ "$DRY_RUN" = "1" ]; then
    printf '[dry-run] quitar líneas previas de %s en /etc/hosts\n' "$DOMAIN"
    printf '[dry-run] añadir: 127.0.0.1 %s %s %s\n' "$DOMAIN" "$WWW" "$MARKER"
    return 0
  fi
  # Idempotente: fuera entradas anteriores del dominio y del marcador.
  ${sudo_prefix}sed -i "/${DOMAIN//./\\.}/d; /zero2-agenda miha\\.es/d; /terror\\.urukais\\.com/d" /etc/hosts
  printf '127.0.0.1 %s %s %s\n' "$DOMAIN" "$WWW" "$MARKER" | ${sudo_prefix}tee -a /etc/hosts >/dev/null
  echo "✔ /etc/hosts actualizado. Comprueba: getent hosts ${DOMAIN}"
  echo "  Abre http://${DOMAIN} (necesita la web levantada en el puerto 80)."
}

check_domain() {
  echo "Comprobando ${DOMAIN} ..."
  if command -v getent >/dev/null 2>&1; then
    getent hosts "$DOMAIN" || echo "! getent no resuelve ${DOMAIN} (¿falta --hosts o el DNS público?)"
  fi
  if command -v dig >/dev/null 2>&1; then
    echo "DNS público: $(dig +short A "$DOMAIN" @1.1.1.1 | tr '\n' ' ')"
  fi
  local code
  code="$(curl -s -o /dev/null -w '%{http_code} %{url_effective}' "http://${DOMAIN}/" 2>/dev/null || echo 'sin respuesta')"
  echo "HTTP ${DOMAIN}: ${code}"
  code="$(curl -s -k -o /dev/null -w '%{http_code} %{url_effective}' "https://${DOMAIN}/" 2>/dev/null || echo 'sin respuesta')"
  echo "HTTPS ${DOMAIN}: ${code}"
  if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
    docker compose ps || true
  fi
}

case "$MODE" in
  hosts) apply_hosts ;;
  check) check_domain ;;
  *) print_plan ;;
esac
