#!/usr/bin/env bash
# Avant chaque déploiement en préprod (DEP-32) : le contenu de la préprod (base
# et fichiers) est remplacé par une copie de celui de prod ; les migrations de la
# nouvelle version sont donc testées sur le vrai contenu. La copie perd les
# comptes de prod ; la préprod garde ses comptes de test (DEP-33).
#
# Sens unique : la prod est montée en lecture seule (DEP-35, CNT-29).
source "$(dirname "$0")/lib.sh"

compose stop site-preprod admin-preprod
tools --volume "$(volume data-prod)":/prod:ro --volume "$(volume uploads-prod)":/prod-uploads:ro \
  --volume "$(volume data-preprod)":/data --volume "$(volume uploads-preprod)":/uploads -- "
  sqlite3 /prod/bessege.sqlite '.backup /tmp/copie.sqlite'
  sqlite3 /tmp/copie.sqlite \"$WITHOUT_ACCOUNTS\"
  if [ -f /data/bessege.sqlite ]; then
    sqlite3 /tmp/copie.sqlite \"ATTACH '/data/bessege.sqlite' AS preprod;
      INSERT INTO users (id, email, name, password_hash, must_change_password, active, session_version)
      SELECT id, email, name, password_hash, must_change_password, active, session_version FROM preprod.users;\"
  fi
  mv /tmp/copie.sqlite /data/bessege.sqlite
  rm -f /data/bessege.sqlite-journal
  find /uploads -mindepth 1 -delete
  cp -a /prod-uploads/. /uploads/
  chown -R 1000:1000 /data /uploads"
echo "Contenu de prod copié en préprod (sans les comptes de prod)"
