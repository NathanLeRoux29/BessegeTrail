import type { BlockContent, PublishedContent } from './blocks'
import { parisIsoDate } from './countdown'
import type { RaceSlug } from './site'

// Données structurées JSON-LD (schema.org) pour les moteurs de recherche.

const entities: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': '\'', '&nbsp;': ' ' }

// Texte brut d'un texte mis en forme (déjà assaini) : une balise de bloc devient
// une espace, une balise en ligne (gras, lien…) disparaît ; entités courantes
// décodées, espaces resserrés.
export function htmlToText(html: string): string {
  return html
    .replace(/<\/?(?:p|li|ul|ol|h[1-6]|br|div)\b[^>]*>/gi, ' ')
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:amp|lt|gt|quot|#39|nbsp);/g, entity => entities[entity]!)
    .replace(/\s+/g, ' ')
    .trim()
}

// FAQPage de la page Infos pratiques (INF-12) : questions de la FAQ rendue
// (visible et non vide), réponses en texte brut. null sinon.
export function faqJsonLd(faq: BlockContent<'infos.faq'>) {
  if (!faq.visible || !faq.items.length) return null
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    'mainEntity': faq.items.map(item => ({
      '@type': 'Question',
      'name': item.question,
      'acceptedAnswer': { '@type': 'Answer', 'text': htmlToText(item.answer) },
    })),
  }
}

// Contenu d'une balise <script type="application/ld+json"> : « < » échappé, pour
// qu'un texte ne puisse pas fermer la balise.
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c')
}

// Plus grande version d'une photo déclinée, en URL absolue ; undefined sans image.
function imageUrl(origin: string, src: string): string | undefined {
  return src ? `${origin}${src.replace(/-960\.webp$/, '-1600.webp')}` : undefined
}

// Objet sans ses champs vides : un champ non renseigné n'est pas publié.
function compact<T extends Record<string, unknown>>(object: T): Partial<T> {
  return Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== '')) as Partial<T>
}

// SportsEvent de l'accueil (SOC-24) : nom, date, lieu, organisateur, inscription.
export function eventJsonLd(content: PublishedContent, origin: string) {
  const { eventName, startDate, place, email, registerUrl } = content.settings
  const address = content['infos.pratiques'].address
  return compact({
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    'name': eventName,
    'url': `${origin}/`,
    'startDate': startDate ? parisIsoDate(startDate) : undefined,
    'eventStatus': 'https://schema.org/EventScheduled',
    'eventAttendanceMode': 'https://schema.org/OfflineEventAttendanceMode',
    'location': place || address ? compact({ '@type': 'Place', 'name': place || address, 'address': address || place }) : undefined,
    'organizer': compact({ '@type': 'Organization', 'name': content.footer.association || eventName, 'email': email }),
    'offers': registerUrl ? { '@type': 'Offer', 'url': registerUrl } : undefined,
    'image': imageUrl(origin, content['home.hero'].image.src),
  })
}

// SportsEvent d'une épreuve (EPR-13), rattaché à l'événement par superEvent. Le
// départ de l'épreuve est un texte libre : la date est celle du jour de l'événement.
export function raceJsonLd(content: PublishedContent, slug: RaceSlug, origin: string) {
  const race = content[`race.${slug}`]
  const { eventName, startDate } = content.settings
  return compact({
    '@context': 'https://schema.org',
    '@type': 'SportsEvent',
    'name': race.name,
    'url': `${origin}/epreuves/${slug}`,
    'startDate': startDate ? startDate.slice(0, 10) : undefined,
    'eventStatus': 'https://schema.org/EventScheduled',
    'eventAttendanceMode': 'https://schema.org/OfflineEventAttendanceMode',
    'image': imageUrl(origin, race.image.src),
    'offers': race.registerUrl ? { '@type': 'Offer', 'url': race.registerUrl } : undefined,
    'superEvent': { '@type': 'SportsEvent', 'name': eventName, 'url': `${origin}/` },
  })
}
