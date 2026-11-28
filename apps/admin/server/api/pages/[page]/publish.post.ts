// CNT-09 : publie tous les brouillons de la page, en une transaction.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  try {
    return { published: publishPage(useRuntimeConfig(event).databasePath, getRouterParam(event, 'page') ?? '', user.id) }
  }
  catch (error) {
    if (error instanceof UnknownPageError) throw createError({ statusCode: 404, message: error.message })
    throw error
  }
})
