import type { BlockContent } from './blocks'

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
