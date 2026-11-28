// Session des éditeurs. Une session révoquée (déconnexion, nouveau mot de passe,
// compte désactivé) est effacée (AUT-09) ; une session valide est prolongée de
// 7 jours (AUT-07). Sans session valide, les routes d'API répondent 401, sauf les
// routes publiques (AUT-12). Les pages sont protégées par app/middleware.
export default defineEventHandler(async (event) => {
  if (getCookie(event, 'bessege-admin') && !event.path.startsWith('/api/auth/')) {
    const session = await getUserSession(event)
    if (session.user) {
      const current = session.secure && isSessionCurrent(useRuntimeConfig(event).databasePath, session.user.id, session.secure.sessionVersion)
      if (current) await setUserSession(event, {})
      else await clearUserSession(event)
    }
  }

  const path = event.path.split('?')[0]!
  if (path.startsWith('/api/') && !isPublicApi(path)) {
    const { user } = await getUserSession(event)
    if (!user) throw createError({ statusCode: 401, message: 'Session expirée. Reconnectez-vous.' })
  }
})
