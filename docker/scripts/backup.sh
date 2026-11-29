#!/usr/bin/env bash
# Sauvegarde du contenu de prod dans $BACKUPS/<nom>/ : base SQLite (copie
# cohérente, sqlite3 .backup) et fichiers envoyés.
#
#   backup.sh <version>   avant un déploiement en prod, nommée avec la version en
#                         cours (DEP-31) ; restaurée par restore.sh (DEP-17).
#   backup.sh --nightly   chaque nuit (cron) : aussi la base Umami, envoi sur le
#                         Google Drive (rclone), 30 jours gardés (DEP-27), et
#                         résultat écrit pour le tableau de bord (DEP-28).
source "$(dirname "$0")/lib.sh"

nightly=false
if [ "${1:-}" = "--nightly" ]; then
  nightly=true
  name="nuit-$(date -u +%Y-%m-%d)"
else
  name="${1:?Usage : backup.sh <version> | --nightly}"
fi
target="$BACKUPS/$name"

save() {
  mkdir -p "$target"
  tools --volume "$(volume data-prod)":/data:ro --volume "$(volume uploads-prod)":/uploads:ro --volume "$target":/backup -- '
    sqlite3 /data/bessege.sqlite ".backup /backup/bessege.sqlite"
    [ "$(sqlite3 /backup/bessege.sqlite "PRAGMA integrity_check")" = ok ]
    tar -czf /backup/uploads.tar.gz -C /uploads .'
  if $nightly; then
    compose exec -T umami-db pg_dump -U umami umami | gzip > "$target/umami.sql.gz"
    rclone copy "$target" "$REMOTE/$name"
    rclone delete --min-age 30d "$REMOTE"
    rclone rmdirs --leave-root "$REMOTE"
    find "$BACKUPS" -mindepth 1 -maxdepth 1 -type d -mtime +30 -exec rm -rf {} +
  fi
}

# DEP-28 : { date, success, lastSuccess } dans le volume de la base, lu par l'admin
# (NUXT_BACKUP_STATUS_PATH). Un échec garde la date de la dernière réussite.
status() {
  local now last
  now="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  if [ "$1" = true ]; then
    last="\"$now\""
  else
    last="$(docker run --rm --volume "$(volume data-prod)":/data:ro "$TOOLS_IMAGE" sh -c 'cat /data/backup-status.json 2>/dev/null' \
      | sed -n 's/.*"lastSuccess": *\("[^"]*"\).*/\1/p')"
    last="${last:-null}"
  fi
  echo "{\"date\":\"$now\",\"success\":$1,\"lastSuccess\":$last}" \
    | docker run --rm -i --volume "$(volume data-prod)":/data "$TOOLS_IMAGE" sh -c 'cat > /data/backup-status.json'
}

# Sous-shell hors de toute condition : `set -e` y arrête la sauvegarde à la
# première erreur (dans un `if`, bash l'ignorerait).
set +e
(set -e; save)
result=$?
set -e
if [ "$result" -eq 0 ]; then
  if $nightly; then status true; fi
  echo "Sauvegarde $name terminée : $target"
else
  if $nightly; then status false; fi
  echo "Échec de la sauvegarde $name" >&2
  exit 1
fi
