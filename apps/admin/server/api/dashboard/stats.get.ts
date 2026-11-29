// Fréquentation du site (DSH-06 à DSH-10), lue dans Umami côté serveur : le
// navigateur ne reçoit que les chiffres, jamais le jeton (DSH-09).
const unavailable = 'Statistiques indisponibles pour le moment'

export default defineEventHandler(async (event) => {
  const period = getQuery(event).periode as Period
  if (!periods.includes(period)) throw createError({ statusCode: 400, message: 'Période inconnue' })
  const { umamiUrl, umamiUsername, umamiPassword, umamiWebsiteId } = useRuntimeConfig(event)
  if (!umamiUrl || !umamiWebsiteId) throw createError({ statusCode: 503, message: unavailable })
  try {
    return await statsService({ url: umamiUrl.replace(/\/$/, ''), username: umamiUsername, password: umamiPassword, websiteId: umamiWebsiteId }).stats(period)
  }
  catch (error) {
    console.error(error)
    throw createError({ statusCode: 503, message: unavailable })
  }
})
