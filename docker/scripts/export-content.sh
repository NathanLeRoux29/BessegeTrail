#!/usr/bin/env bash
# Copie du contenu de prod pour le poste d'un développeur (DEP-34), appelée par
# `pnpm content:pull` par SSH : archive (base sans comptes ni sessions, fichiers
# envoyés) écrite sur la sortie standard. Lecture seule (DEP-35, CNT-29).
source "$(dirname "$0")/lib.sh"

docker run --rm --volume "$(volume data-prod)":/data:ro --volume "$(volume uploads-prod)":/uploads:ro "$TOOLS_IMAGE" sh -euc "
  apk add --no-cache sqlite >/dev/null
  mkdir /export
  sqlite3 /data/bessege.sqlite '.backup /export/bessege.sqlite'
  sqlite3 /export/bessege.sqlite \"$WITHOUT_ACCOUNTS VACUUM;\"
  cp -a /uploads /export/uploads
  tar -czf - -C /export ."
