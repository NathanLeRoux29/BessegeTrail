// Contenu publié de tous les blocs, pour l'aperçu de l'éditeur (EDI-04) : les
// blocs des autres pages y gardent leur version publiée.
export default defineEventHandler(event => readPublishedContent(useRuntimeConfig(event).databasePath))
