#!/usr/bin/env bash
# Retour arrière (DEP-17), lancé par le workflow manuel « Rollback » : redéploie
# une version précédente. Avec --contenu (prod), le contenu revient aussi à la
# sauvegarde faite sous cette version, avant le déploiement suivant (DEP-31) ;
# le contenu actuel est d'abord sauvegardé (« retour-depuis-<version> »).
#
#   rollback.sh <prod|preprod> <version> [--contenu]
source "$(dirname "$0")/lib.sh"

env_name="${1:?Usage : rollback.sh <prod|preprod> <version> [--contenu]}"
version="${2:?Usage : rollback.sh <prod|preprod> <version> [--contenu]}"
check_target "$env_name" "$version"
with_content=false
if [ "${3:-}" = "--contenu" ]; then
  if [ "$env_name" != prod ]; then
    echo "--contenu ne concerne que la prod (la préprod reçoit une copie de la prod)" >&2
    exit 1
  fi
  if [ ! -f "$BACKUPS/$version/bessege.sqlite" ]; then
    echo "Aucune sauvegarde du contenu sous la version $version" >&2
    exit 1
  fi
  with_content=true
fi

if $with_content; then
  "$(dirname "$0")/backup.sh" "retour-depuis-$(current_version prod)"
  compose stop site-prod admin-prod
  restore_content "$version"
fi
set_version "$env_name" "$version"
start "$env_name"
echo "Retour à la version $version en $env_name$($with_content && echo ', contenu compris')"
