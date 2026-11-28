import { describe, expect, it } from 'vitest'
import { blockKeys } from '../shared/content/blocks'
import { editorPages, pageBlockKeys } from '../shared/content/pages'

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
