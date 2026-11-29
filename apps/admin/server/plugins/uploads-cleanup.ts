// CNT-25 : nettoyage des fichiers inutilisés, une minute après le démarrage
// (la base est prête), puis chaque jour. Les minuteurs ne retiennent pas le
// processus.
export default defineNitroPlugin(() => {
  const { databasePath, uploadsDir } = useRuntimeConfig()
  const run = () => {
    try {
      const removed = cleanUploads(databasePath, uploadsDir)
      if (removed.length) console.info(`Fichiers inutilisés supprimés : ${removed.join(', ')}`)
    }
    catch (error) {
      console.error('Nettoyage des fichiers inutilisés impossible', error)
    }
  }
  setTimeout(run, 60_000).unref()
  setInterval(run, 24 * 3600 * 1000).unref()
})
