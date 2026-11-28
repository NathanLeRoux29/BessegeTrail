import type { H3Event } from 'h3'

// Contenu publié de tous les blocs (CNT-08), en lecture seule ; 503 si la base est
// absente ou illisible (l'admin ne l'a pas encore créée).
export function publishedContentOr503(event: H3Event) {
  try {
    return readPublishedContent(useRuntimeConfig(event).databasePath)
  }
  catch (error) {
    console.error(error)
    throw createError({ statusCode: 503, message: 'Contenu indisponible' })
  }
}
