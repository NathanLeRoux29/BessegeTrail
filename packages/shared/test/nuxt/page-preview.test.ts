import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { PagePreview } from '#components'
import { editorPages } from '../../shared/content/pages'
import { contentWith } from '../fixtures'

function mountPreview(page: string, overrides: Partial<Record<string, object>> = {}) {
  return mountSuspended(PagePreview, { props: { page, content: contentWith([], overrides) } })
}

describe('PagePreview', () => {
  it('EDI-04 : l’aperçu de l’accueil rend les composants du site, header et footer compris', async () => {
    const wrapper = await mountPreview('accueil', { 'home.presentation': { title: 'Titre du brouillon' } })

    expect(wrapper.find('header').exists()).toBe(true)
    expect(wrapper.find('footer').exists()).toBe(true)
    expect(wrapper.get('main#contenu #presentation h2').text()).toBe('Titre du brouillon')
  })

  it('EDI-04 : l’aperçu d’une épreuve rend sa page, même masquée', async () => {
    const content = contentWith(['race.trail-13'], { 'race.trail-13': { name: 'La Petite Cèze' } })
    const wrapper = await mountSuspended(PagePreview, { props: { page: 'epreuve-trail-13', content } })

    expect(wrapper.get('h1').text()).toBe('La Petite Cèze')
  })

  it('EDI-12 : une épreuve masquée est signalée en haut de son aperçu', async () => {
    const hidden = await mountSuspended(PagePreview, { props: { page: 'epreuve-trail-13', content: contentWith(['race.trail-13']) } })
    const shown = await mountPreview('epreuve-trail-13')

    expect(hidden.get('.preview-notice').text()).toContain('Épreuve masquée')
    expect(hidden.get('.preview-notice').text()).toContain('cartes de l’accueil')
    expect(shown.find('.preview-notice').exists()).toBe(false)
  })

  it('EDI-04 : l’aperçu des infos pratiques et des pages légales', async () => {
    expect((await mountPreview('infos-pratiques', { 'infos.page': { title: 'Sur place' } })).get('h1').text()).toBe('Sur place')
    expect((await mountPreview('confidentialite', { 'page.confidentialite': { title: 'Vos données' } })).get('h1').text()).toBe('Vos données')
  })

  it('EDI-03 : les éléments communs ont l’accueil comme aperçu', async () => {
    const wrapper = await mountPreview('elements-communs', { header: { title: 'Trail des Cévennes' } })

    expect(wrapper.get('header').text()).toContain('Trail des Cévennes')
    expect(wrapper.find('#presentation').exists()).toBe(true)
  })

  it('EDI-07 : chaque section de l’éditeur a sa cible dans l’aperçu de sa page', async () => {
    for (const page of editorPages) {
      const wrapper = await mountSuspended(PagePreview, { props: { page: page.id, content: contentWith() } })
      for (const section of page.sections) {
        expect(wrapper.findAll(section.preview), `${page.id} › ${section.label}`).toHaveLength(1)
      }
    }
  })
})
