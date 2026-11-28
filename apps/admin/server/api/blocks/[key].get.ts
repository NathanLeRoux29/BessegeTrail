// Bloc de contenu pour l'éditeur : version publiée, brouillon et révision (à
// renvoyer à l'enregistrement, CNT-13).
export default defineEventHandler((event) => {
  try {
    return readBlock(useRuntimeConfig(event).databasePath, getRouterParam(event, 'key') ?? '')
  }
  catch (error) {
    if (error instanceof UnknownBlockError) throw createError({ statusCode: 404, message: error.message })
    throw error
  }
})
