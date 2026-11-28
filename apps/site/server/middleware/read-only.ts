// AUT-17 : le site public est en lecture seule. Toute requête qui pourrait écrire
// (POST, PUT, PATCH, DELETE…) est refusée, page comme route d'API.
export default defineEventHandler((event) => {
  if (event.method === 'GET' || event.method === 'HEAD') return
  setResponseHeader(event, 'Allow', 'GET, HEAD')
  throw createError({ statusCode: 405, message: 'Méthode non autorisée' })
})
