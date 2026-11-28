import type { PublishedContent } from './blocks'
import { visibleRaces } from './races'

// Sitemap et robots.txt du site public (SOC-23).

// Pages publiques indexables : accueil, Infos pratiques, épreuves visibles (une
// épreuve masquée répond 404, EPR-11) et pages légales.
export function sitemapPaths(content: PublishedContent): string[] {
  return [
    '/',
    '/infos-pratiques',
    ...visibleRaces(content).map(race => `/epreuves/${race.slug}`),
    '/mentions-legales',
    '/confidentialite',
  ]
}

export function sitemapXml(origin: string, paths: string[]): string {
  const urls = paths.map(path => `<url><loc>${origin}${path}</loc></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}

export function robotsTxt(origin: string): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${origin}/sitemap.xml\n`
}
