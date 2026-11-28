// Déconnexion (AUT-08) : sessions de l'éditeur rendues caduques, cookie effacé.
export default defineEventHandler(async (event) => {
  const { user } = await getUserSession(event)
  if (user) endSessions(useRuntimeConfig(event).databasePath, user.id)
  await clearUserSession(event)
  setResponseStatus(event, 204)
  return null
})
