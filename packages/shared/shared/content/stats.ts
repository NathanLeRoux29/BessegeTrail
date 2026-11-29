// Statistiques de visite (Umami, sans cookie) : script du site (SOC-26) et
// événements des boutons (SOC-27), lus par le tableau de bord (DSH-06, DSH-08).

export const statsEvents = { register: 'inscription', results: 'resultats' } as const

// Épreuve des boutons d'inscription généraux (bannière, header).
export const allRaces = 'Toutes les épreuves'

// Attributs lus par le script Umami : un clic est enregistré comme événement,
// avec le nom de l'épreuve.
export function statsAttributes(event: keyof typeof statsEvents, race: string) {
  return { 'data-umami-event': statsEvents[event], 'data-umami-event-epreuve': race }
}

// SOC-26 : script chargé seulement si le serveur de statistiques est configuré
// (en production : NUXT_PUBLIC_UMAMI_HOST et NUXT_PUBLIC_UMAMI_WEBSITE_ID).
export function umamiScript(host: string, websiteId: string) {
  if (!host || !websiteId) return null
  return { 'src': `${host.replace(/\/$/, '')}/script.js`, 'defer': true, 'data-website-id': websiteId }
}
