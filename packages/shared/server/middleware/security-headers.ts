// AUT-14 à AUT-16 : en-têtes de sécurité sur chaque réponse, en production (en
// développement, HSTS et la CSP gêneraient le rechargement à chaud).
export default defineEventHandler((event) => {
  if (import.meta.dev) return
  const { appName, public: { umamiHost } } = useRuntimeConfig(event)
  setResponseHeaders(event, appName === 'admin' ? securityHeaders('admin') : securityHeaders('site', umamiHost))
})
