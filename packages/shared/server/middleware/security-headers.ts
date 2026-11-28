// AUT-14 à AUT-16 : en-têtes de sécurité sur chaque réponse, en production (en
// développement, HSTS et la CSP gêneraient le rechargement à chaud).
export default defineEventHandler((event) => {
  if (import.meta.dev) return
  setResponseHeaders(event, securityHeaders(useRuntimeConfig(event).appName === 'admin' ? 'admin' : 'site'))
})
