// AUT-13 : protection CSRF. Une requête d'écriture d'une autre origine (ou sans
// origine) est refusée. Derrière Caddy, l'hôte et le protocole publics arrivent
// dans X-Forwarded-Host et X-Forwarded-Proto.
export default defineEventHandler((event) => {
  if (!isWriteMethod(event.method)) return
  const expected = getRequestURL(event, { xForwardedHost: true, xForwardedProto: true }).origin
  if (!isAllowedOrigin(getRequestHeader(event, 'origin'), expected)) {
    throw createError({ statusCode: 403, message: 'Origine de la requête refusée' })
  }
})
