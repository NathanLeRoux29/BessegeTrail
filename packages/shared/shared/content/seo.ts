import type { PublishedContent } from './blocks'
import { frenchNumber } from './races'
import type { RaceSlug } from './site'

// Référencement de chaque page (SOC-21, SOC-22, EPR-12) : titre, description et
// image de partage. Les champs SEO saisis dans le back-office priment ; vides, une
// valeur propre à la page est construite à partir du nom de l'événement.

export type SeoPage
  = | { kind: 'home' }
    | { kind: 'infos' }
    | { kind: 'race', slug: RaceSlug }
    | { kind: 'legal', key: 'page.mentions-legales' | 'page.confidentialite' }

export interface PageSeo {
  title: string
  description: string
  // Chemin local de l'image de partage, '' si aucune.
  image: string
}

// Plus grande version d'une photo déclinée (CNT-19), pour les aperçus de partage.
function largest(src: string): string {
  return src.replace(/-960\.webp$/, '-1600.webp')
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

export function pageSeo(content: PublishedContent, page: SeoPage): PageSeo {
  const { eventName, dateLabel, place } = content.settings
  const when = [dateLabel && lowerFirst(dateLabel), place].filter(Boolean).join(', ')
  const heroImage = largest(content['home.hero'].image.src)

  switch (page.kind) {
    case 'home': {
      const seo = content.settings.seo
      return {
        title: seo.title || [eventName, dateLabel, place].filter(Boolean).join(' · '),
        description: seo.description || `${[eventName, when].filter(Boolean).join(', ')} : les épreuves, les inscriptions et les infos pratiques.`,
        image: heroImage,
      }
    }
    case 'infos': {
      const infos = content['infos.page']
      return {
        title: infos.seo.title || `${infos.title} · ${eventName}`,
        description: infos.seo.description || infos.intro || `${infos.title} du ${eventName} : accès, horaires et questions fréquentes.`,
        image: heroImage,
      }
    }
    case 'race': {
      const race = content[`race.${page.slug}`]
      const distance = race.distance === null ? '' : `${frenchNumber.format(race.distance)} km`
      const elevation = race.elevationGain === null ? '' : `${frenchNumber.format(race.elevationGain)} m de dénivelé positif`
      const figures = [distance && `de ${distance}`, elevation && `et ${elevation}`].filter(Boolean).join(' ')
      return {
        title: race.seo.title || `${race.name}${distance ? ` (${distance})` : ''} · ${eventName}`,
        description: race.seo.description || `${[race.type, figures].filter(Boolean).join(' ')}. ${[eventName, dateLabel && lowerFirst(dateLabel)].filter(Boolean).join(', ')}.`,
        image: largest(race.image.src) || heroImage,
      }
    }
    case 'legal': {
      const legal = content[page.key]
      return {
        title: legal.seo.title || `${legal.title} · ${eventName}`,
        description: legal.seo.description || `${legal.title} du site du ${eventName}.`,
        image: heroImage,
      }
    }
  }
}
