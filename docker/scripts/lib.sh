# Fonctions communes des scripts du serveur (spec 09), copiés dans
# /opt/bessege/scripts par le déploiement. Chargé par `source`.
set -euo pipefail

# Projet Compose de production, dossier du serveur, sauvegardes locales.
PROJECT="${BESSEGE_PROJECT:-trail-besseges}"
DIR="${BESSEGE_DIR:-/opt/bessege}"
BACKUPS="${BESSEGE_BACKUPS:-$DIR/backups}"
# Copie sur le Google Drive de l'association (rclone config, DEP-27).
REMOTE="${BESSEGE_REMOTE:-drive:bessege}"
# Image des outils (sqlite3, tar) : un conteneur jetable qui monte les volumes.
TOOLS_IMAGE="alpine:3.22"

volume() {
  echo "${PROJECT}_$1"
}

compose() {
  ${BESSEGE_COMPOSE:-docker compose} --project-name "$PROJECT" --file "$DIR/compose.prod.yaml" --env-file "$DIR/.env" "$@"
}

# Lance une commande shell dans le conteneur d'outils, avec sqlite3 installé.
# Usage : tools <options docker run (volumes)…> -- '<commande>'
tools() {
  local options=()
  while [ "$1" != "--" ]; do options+=("$1"); shift; done
  shift
  docker run --rm "${options[@]}" "$TOOLS_IMAGE" sh -euc "apk add --no-cache sqlite >/dev/null; $1"
}

# Requêtes qui retirent d'une copie de la base les comptes des éditeurs et leurs
# traces (DEP-33, DEP-34). Les sessions sont des cookies scellés : sans compte,
# plus aucune n'est valable.
WITHOUT_ACCOUNTS="PRAGMA foreign_keys = OFF;
UPDATE blocks SET published_by = NULL, draft_by = NULL;
UPDATE page_versions SET published_by = NULL;
DELETE FROM users;"

# Environnement (prod ou preprod) et version (numéro semver, sans « v ») reçus
# d'un workflow : validés avant toute action.
check_target() {
  case "$1" in prod | preprod) ;; *) echo "Environnement inconnu : $1 (prod ou preprod)" >&2; return 1 ;; esac
  if ! [[ "$2" =~ ^[0-9]+\.[0-9]+\.[0-9]+(-[0-9A-Za-z.]+)?$ ]]; then
    echo "Version invalide : $2" >&2
    return 1
  fi
}

# Variable de version d'un environnement dans .env : PROD_VERSION, PREPROD_VERSION.
version_variable() {
  echo "$(echo "$1" | tr '[:lower:]' '[:upper:]')_VERSION"
}

current_version() {
  sed -n "s/^$(version_variable "$1")=//p" "$DIR/.env"
}

set_version() {
  sed -i "s/^$(version_variable "$1")=.*/$(version_variable "$1")=$2/" "$DIR/.env"
}

# DEP-14, DEP-15 : nouvelles images, puis l'admin (migrations, validation du
# contenu) et enfin le site ; chacun doit être en bonne santé en 60 secondes.
start() {
  compose pull "admin-$1" "site-$1"
  compose up -d --wait --wait-timeout 60 "admin-$1"
  compose up -d --wait --wait-timeout 60 "site-$1"
}

# Contenu de prod remplacé par une sauvegarde (base et fichiers), services arrêtés.
restore_content() {
  local source_dir="$BACKUPS/$1"
  if [ ! -f "$source_dir/bessege.sqlite" ] || [ ! -f "$source_dir/uploads.tar.gz" ]; then
    echo "Sauvegarde introuvable ou incomplète : $source_dir" >&2
    return 1
  fi
  tools --volume "$(volume data-prod)":/data --volume "$(volume uploads-prod)":/uploads --volume "$source_dir":/backup:ro -- '
    cp /backup/bessege.sqlite /data/bessege.sqlite.restauration
    mv /data/bessege.sqlite.restauration /data/bessege.sqlite
    rm -f /data/bessege.sqlite-journal
    find /uploads -mindepth 1 -delete
    tar -xzf /backup/uploads.tar.gz -C /uploads
    chown -R 1000:1000 /data /uploads'
}
