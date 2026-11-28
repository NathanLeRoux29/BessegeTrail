// CNT-10 : « Annuler les modifications » supprime les brouillons de la page.
export default defineEventHandler(async (event) => {
  await requireUserSession(event)
  try {
    return { cancelled: cancelPage(useRuntimeConfig(event).databasePath, getRouterParam(event, 'page') ?? '') }
  }
  catch (error) {
    if (error instanceof UnknownPageError) throw createError({ statusCode: 404, message: error.message })
    throw error
  }
})
