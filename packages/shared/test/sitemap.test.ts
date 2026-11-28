import { describe, expect, it } from 'vitest'
import { robotsTxt, sitemapPaths, sitemapXml } from '../shared/content/sitemap'
import { contentWith } from './fixtures'

describe('sitemap', () => {
  it('SOC-23 : le sitemap liste l’accueil, les infos pratiques, les épreuves visibles et les pages légales', () => {
    expect(sitemapPaths(contentWith(['race.trail-13']))).toEqual([
      '/',
      '/infos-pratiques',
      '/epreuves/trail-40',
      '/epreuves/trail-20',
      '/epreuves/randonnee',
      '/epreuves/marche-solidaire',
      '/mentions-legales',
      '/confidentialite',
    ])
  })

  it('SOC-23 : chaque page est une URL absolue du sitemap', () => {
    const xml = sitemapXml('https://trail-besseges.fr', ['/', '/infos-pratiques'])

    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/)
    expect(xml).toContain('<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    expect(xml).toContain('<url><loc>https://trail-besseges.fr/</loc></url>')
    expect(xml).toContain('<url><loc>https://trail-besseges.fr/infos-pratiques</loc></url>')
  })

  it('SOC-23 : robots.txt autorise l’indexation et référence le sitemap', () => {
    expect(robotsTxt('https://trail-besseges.fr')).toBe('User-agent: *\nAllow: /\n\nSitemap: https://trail-besseges.fr/sitemap.xml\n')
  })
})
