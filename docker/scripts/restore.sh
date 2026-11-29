#!/usr/bin/env bash
# Restaure le contenu de prod (base et fichiers) depuis une sauvegarde de
# $BACKUPS, après une panne (DEP-29). Le site et l'admin de prod sont arrêtés
# pendant la copie, puis relancés (l'admin d'abord : il valide le contenu).
# Pour revenir aussi à une version précédente du code : rollback.sh (DEP-17).
#
#   restore.sh <nom de la sauvegarde>
source "$(dirname "$0")/lib.sh"

name="${1:?Usage : restore.sh <nom de la sauvegarde>}"
if [ ! -f "$BACKUPS/$name/bessege.sqlite" ]; then
  echo "Sauvegarde introuvable : $BACKUPS/$name" >&2
  exit 1
fi

compose stop site-prod admin-prod
restore_content "$name"
compose up -d --wait --wait-timeout 60 admin-prod
compose up -d --wait --wait-timeout 60 site-prod
echo "Contenu de prod restauré depuis $name"
