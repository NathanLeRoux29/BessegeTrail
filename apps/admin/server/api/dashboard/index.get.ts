import { dirname } from 'node:path'

// Tableau de bord (spec 07) : départ (DSH-01), sauvegarde (DSH-03), version
// (DSH-04) et espace disque (DSH-05). La santé du site, plus lente, a sa propre route.
export default defineEventHandler((event) => {
  const { databasePath, backupStatusPath, appVersion } = useRuntimeConfig(event)
  const { settings } = readPublishedContent(databasePath)
  return {
    start: startLabel(settings.startDate),
    backup: backupStatus(readBackupFile(backupStatusPath)),
    version: { tone: 'ok', label: versionLabel(appVersion), detail: 'Version en ligne' } satisfies Indicator,
    disk: diskIndicator(readDiskSpace(dirname(databasePath))),
  }
})
