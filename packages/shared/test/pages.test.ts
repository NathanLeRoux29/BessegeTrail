import { describe, expect, it } from 'vitest'
import { blockKeys, blockSchemas } from '../shared/content/blocks'
import { editorPages, pageBlockKeys, pageSections } from '../shared/content/pages'

describe('pages et blocs', () => {
  it('CNT-09 : chaque page regroupe ses blocs (accueil, infos, épreuve, page légale, éléments communs)', () => {
    expect(pageBlockKeys('accueil')).toEqual(['home.hero', 'home.presentation', 'home.epreuves', 'home.galerie', 'home.benevoles', 'home.partenaires', 'home.contact'])
    expect(pageBlockKeys('infos-pratiques')).toEqual(['infos.page', 'infos.pratiques', 'infos.faq'])
    expect(pageBlockKeys('epreuve-trail-40')).toEqual(['race.trail-40'])
    expect(pageBlockKeys('mentions-legales')).toEqual(['page.mentions-legales'])
    expect(pageBlockKeys('elements-communs')).toEqual(['settings', 'header', 'footer'])
  })

  it('CNT-09 : chaque bloc appartient à exactement une page', () => {
    const keys = editorPages.flatMap(page => pageBlockKeys(page.id))

    expect([...keys].sort()).toEqual([...blockKeys].sort())
  })

  it('une page inconnue n’a pas de blocs', () => {
    expect(pageBlockKeys('inconnue')).toBeNull()
  })
})

describe('sections de l’éditeur', () => {
  it('EDI-02 : le formulaire liste les sections de la page dans l’ordre d’affichage', () => {
    expect(pageSections('accueil')?.map(section => section.label)).toEqual(['Bannière', 'Présentation', 'Les épreuves', 'Galerie', 'Bénévoles', 'Partenaires', 'Contact'])
    expect(pageSections('infos-pratiques')?.map(section => section.label)).toEqual(['En-tête de la page', 'Sur place', 'Questions fréquentes'])
    expect(pageSections('epreuve-trail-20')?.map(section => section.label)).toEqual(['Informations générales', 'Parcours', 'Inscription et résultats'])
    expect(pageSections('confidentialite')?.map(section => section.label)).toEqual(['Contenu'])
    expect(pageSections('elements-communs')?.map(section => section.label)).toEqual(['Paramètres généraux', 'Header', 'Footer'])
  })

  it('EDI-02 : les sections couvrent les blocs de la page, dans leur ordre', () => {
    for (const page of editorPages) {
      expect([...new Set(page.sections.map(section => section.block))]).toEqual(page.keys)
    }
  })

  it('EDI-12 : une section est masquable si son bloc a un champ « visible », une fois par bloc', () => {
    for (const page of editorPages) {
      for (const key of page.keys) {
        const hideable = page.sections.filter(section => section.block === key && section.hideable)
        expect(hideable.length, key).toBe('visible' in blockSchemas[key].shape ? 1 : 0)
      }
    }
  })

  it('les sections d’une page ont des identifiants distincts', () => {
    for (const page of editorPages) {
      expect(new Set(page.sections.map(section => section.id)).size).toBe(page.sections.length)
    }
  })

  it('chaque page a sa catégorie, affichée au-dessus de son titre', () => {
    expect(Object.fromEntries(editorPages.map(page => [page.id, page.kind]))).toMatchObject({
      'accueil': 'Page',
      'infos-pratiques': 'Page',
      'epreuve-marche-solidaire': 'Épreuve',
      'mentions-legales': 'Page légale',
      'elements-communs': 'Éléments communs',
    })
  })

  it('EDI-07 : chaque section a sa cible dans l’aperçu (sélecteur CSS)', () => {
    for (const page of editorPages) {
      for (const section of page.sections) expect(section.preview, `${page.id} › ${section.id}`).toMatch(/^[#.a-z]/)
    }
  })

  it('EDI-23 : chaque page a son adresse sur le site public', () => {
    expect(Object.fromEntries(editorPages.map(page => [page.id, page.path]))).toEqual({
      'accueil': '/',
      'infos-pratiques': '/infos-pratiques',
      'epreuve-trail-40': '/epreuves/trail-40',
      'epreuve-trail-20': '/epreuves/trail-20',
      'epreuve-trail-13': '/epreuves/trail-13',
      'epreuve-randonnee': '/epreuves/randonnee',
      'epreuve-marche-solidaire': '/epreuves/marche-solidaire',
      'mentions-legales': '/mentions-legales',
      'confidentialite': '/confidentialite',
      'elements-communs': '/',
    })
  })

  it('une page inconnue n’a pas de sections', () => {
    expect(pageSections('inconnue')).toBeNull()
  })
})
