import migrations from '#bessege/migrations'
import { demoContent } from '#bessege/content/demo'

// Démarrage de l'admin, seul à écrire dans la base (CNT-26) :
// 1. migrations Drizzle (structure de la base) ;
// 2. migrations de contenu (CNT-31), une seule fois chacune ;
// 3. contenu de démo des blocs absents (CNT-16), déjà au format actuel ;
// 4. validation de tout le contenu (CNT-33).
// En cas d'échec, le serveur ne démarre pas et le déploiement échoue (DEP-15).
export default defineNitroPlugin(() => {
  const { databasePath } = useRuntimeConfig()
  prepareDatabase(databasePath, migrations)
  const applied = runContentMigrations(databasePath, contentMigrations)
  if (applied.length > 0) console.info(`Migrations de contenu appliquées : ${applied.join(', ')}`)
  const loaded = loadDemoContent(databasePath, demoContent)
  if (loaded.length > 0) console.info(`Contenu de démo chargé : ${loaded.join(', ')}`)
  try {
    assertValidContent(databasePath)
  }
  catch (error) {
    console.error((error as Error).message)
    throw error
  }
})
