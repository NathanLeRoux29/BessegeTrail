// CNT-15 : une version publiée devient le brouillon de la page.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  try {
    restoreVersion(useRuntimeConfig(event).databasePath, getRouterParam(event, 'page') ?? '', Number(getRouterParam(event, 'id')), user.id)
    return { restored: true }
  }
  catch (error) {
    if (error instanceof UnknownVersionError) throw createError({ statusCode: 404, message: error.message })
    throw error
  }
})
