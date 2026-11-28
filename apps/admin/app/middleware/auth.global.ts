// AUT-11 : toutes les pages de l'admin, sauf la connexion, demandent une session.
// Un éditeur déjà connecté qui ouvre la connexion va au tableau de bord.
export default defineNuxtRouteMiddleware((to) => {
  const { loggedIn } = useUserSession()
  if (to.path === '/connexion') {
    if (loggedIn.value) return navigateTo('/')
    return
  }
  if (!loggedIn.value) return navigateTo('/connexion')
})
