import { describe, expect, it } from 'vitest'
import { pageSeo, type SeoPage } from '../shared/content/seo'
import { contentWith } from './fixtures'

const emptySeo = { seo: { title: '', description: '' } }
// Contenu de démo, tous les champs SEO vidés : seules les valeurs par défaut restent.
const withoutSeo = contentWith([], {
  'settings': emptySeo,
  'infos.page': emptySeo,
  'race.trail-40': emptySeo,
  'race.randonnee': emptySeo,
  'page.mentions-legales': emptySeo,
  'page.confidentialite': emptySeo,
})

const pages: SeoPage[] = [
  { kind: 'home' },
  { kind: 'infos' },
  { kind: 'race', slug: 'trail-40' },
  { kind: 'race', slug: 'randonnee' },
  { kind: 'legal', key: 'page.mentions-legales' },
  { kind: 'legal', key: 'page.confidentialite' },
]

describe('pageSeo', () => {
  it('SOC-21 : le titre et la description saisis dans le back-office sont repris', () => {
    const content = contentWith()

    expect(pageSeo(content, { kind: 'home' })).toMatchObject(content.settings.seo)
    expect(pageSeo(content, { kind: 'race', slug: 'trail-40' })).toMatchObject(content['race.trail-40'].seo)
  })

  it('SOC-21 : sans saisie, titre et description sont construits à partir du nom de l’événement', () => {
    expect(pageSeo(withoutSeo, { kind: 'home' })).toMatchObject({
      title: 'Trail de Bessèges · Samedi 17 avril 2027 · Bessèges (Gard)',
      description: 'Trail de Bessèges, samedi 17 avril 2027, Bessèges (Gard) : les épreuves, les inscriptions et les infos pratiques.',
    })
    expect(pageSeo(withoutSeo, { kind: 'legal', key: 'page.mentions-legales' })).toMatchObject({
      title: 'Mentions légales · Trail de Bessèges',
      description: 'Mentions légales du site du Trail de Bessèges.',
    })
  })

  it('SOC-21 : titres et descriptions sont uniques d’une page à l’autre, même sans saisie', () => {
    const seo = pages.map(page => pageSeo(withoutSeo, page))

    expect(new Set(seo.map(page => page.title)).size).toBe(pages.length)
    expect(new Set(seo.map(page => page.description)).size).toBe(pages.length)
  })

  it('EPR-12 : une épreuve a par défaut son titre, sa description et son image de bannière, en grand', () => {
    expect(pageSeo(withoutSeo, { kind: 'race', slug: 'trail-40' })).toEqual({
      title: 'La Cévenole (40 km) · Trail de Bessèges',
      description: 'Trail de 40 km et 1 900 m de dénivelé positif. Trail de Bessèges, samedi 17 avril 2027.',
      image: '/demo/images/epreuve-trail-40-1600.webp',
    })
  })

  it('SOC-22 : les autres pages ont pour image la bannière de l’accueil', () => {
    expect(pageSeo(withoutSeo, { kind: 'infos' }).image).toBe('/demo/images/banniere-1600.webp')
    expect(pageSeo(withoutSeo, { kind: 'race', slug: 'trail-40' }).image).not.toBe('/demo/images/banniere-1600.webp')
  })
})
