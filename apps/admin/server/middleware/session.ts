// AUT-07 : la session est prolongée à chaque utilisation (cookie scellé à nouveau,
// 7 jours à partir de maintenant). Sans cookie de session, rien à faire : une
// requête anonyme (healthcheck…) n'a pas besoin du secret de scellement.
export default defineEventHandler(async (event) => {
  if (event.path.startsWith('/api/auth/') || !getCookie(event, 'bessege-admin')) return
  const session = await getUserSession(event)
  if (session.user) await setUserSession(event, {})
})
