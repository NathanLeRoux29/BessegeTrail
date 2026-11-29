#!/usr/bin/env bash
# pnpm content:pull (DEP-34) : charge dans l'environnement Docker local une copie
# du contenu de prod, sans comptes ni sessions. Le serveur n'est que lu
# (export-content.sh, DEP-35) : rien ne repart vers la prod.
#
# BESSEGE_SERVER : accès SSH au serveur, ex. deploy@trail-besseges.fr.
set -euo pipefail
server="${BESSEGE_SERVER:?Indiquez le serveur : BESSEGE_SERVER=deploy@trail-besseges.fr pnpm content:pull}"
project="${BESSEGE_LOCAL_PROJECT:-bessege}"
root="$(cd "$(dirname "$0")/.." && pwd)"
archive="$(mktemp -d)"
trap 'rm -rf "$archive"' EXIT

ssh "$server" /opt/bessege/scripts/export-content.sh > "$archive/contenu.tar.gz"

compose() {
  ${BESSEGE_COMPOSE:-docker compose} --project-name "$project" --file "$root/compose.yaml" "$@"
}
compose stop admin site
docker run --rm --volume "${project}_data":/data --volume "${project}_uploads":/uploads --volume "$archive":/import:ro alpine:3.22 sh -euc '
  mkdir /tmp/contenu
  tar -xzf /import/contenu.tar.gz -C /tmp/contenu
  cp /tmp/contenu/bessege.sqlite /data/bessege.sqlite
  rm -f /data/bessege.sqlite-journal
  find /uploads -mindepth 1 -delete
  cp -a /tmp/contenu/uploads/. /uploads/
  chown -R 1000:1000 /data /uploads'
compose up -d admin site
echo "Contenu de prod chargé, sans comptes. Créez le vôtre :"
echo "  docker compose exec admin sh -c 'node scripts/build-cli.mjs .cli && node .cli/admin-user.mjs create --email … --name …'"
