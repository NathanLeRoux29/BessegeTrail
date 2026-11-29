#!/usr/bin/env bash
# pnpm content:reset (DEP-34) : l'environnement Docker local revient au contenu de
# démonstration (l'admin le recharge au démarrage). Les comptes locaux restent.
set -euo pipefail
project="${BESSEGE_LOCAL_PROJECT:-bessege}"
root="$(cd "$(dirname "$0")/.." && pwd)"

compose() {
  ${BESSEGE_COMPOSE:-docker compose} --project-name "$project" --file "$root/compose.yaml" "$@"
}
compose stop admin site
docker run --rm --volume "${project}_data":/data --volume "${project}_uploads":/uploads alpine:3.22 sh -euc '
  apk add --no-cache sqlite >/dev/null
  if [ -f /data/bessege.sqlite ]; then
    sqlite3 /data/bessege.sqlite "DELETE FROM page_versions; DELETE FROM blocks;"
  fi
  find /uploads -mindepth 1 -delete'
compose up -d admin site
echo "Contenu de démonstration rétabli."
