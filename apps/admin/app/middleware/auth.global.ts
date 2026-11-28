// AUT-11 : toutes les pages de l'admin, sauf la connexion, demandent une session.
// Un éditeur déjà connecté qui ouvre la connexion va au tableau de bord. AUT-03 :
// avec un mot de passe temporaire, seule la page de changement est accessible.
export default defineNuxtRouteMiddleware((to) => {
  const { loggedIn, session } = useUserSession()
  if (to.path === '/connexion') {
    if (loggedIn.value) return navigateTo('/')
    return
  }
  if (!loggedIn.value) return navigateTo('/connexion')

  const mustChangePassword = Boolean(session.value?.mustChangePassword)
  if (mustChangePassword && to.path !== '/mot-de-passe') return navigateTo('/mot-de-passe')
  if (!mustChangePassword && to.path === '/mot-de-passe') return navigateTo('/mon-compte')
})
