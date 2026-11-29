// Tableau de bord (spec 07) : départ (DSH-01), sauvegarde (DSH-03) et version
// (DSH-04). La santé du site, plus lente, a sa propre route.
export default defineEventHandler((event) => {
  const { databasePath, backupStatusPath, appVersion } = useRuntimeConfig(event)
  const { settings } = readPublishedContent(databasePath)
  return {
    start: startLabel(settings.startDate),
    backup: backupStatus(readBackupFile(backupStatusPath)),
    version: { tone: 'ok', label: versionLabel(appVersion), detail: 'Version en ligne' } satisfies Indicator,
  }
})
