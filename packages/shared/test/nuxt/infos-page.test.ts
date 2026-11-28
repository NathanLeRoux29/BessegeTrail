import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { InfosPage } from '#components'
import { contentWith } from '../fixtures'

function mountInfos(hidden: string[] = [], overrides: Partial<Record<string, object>> = {}) {
  return mountSuspended(InfosPage, { props: { content: contentWith(hidden, overrides) } })
}

describe('InfosPage', () => {
  it('INF-05 : l’en-tête affiche la date et le lieu, le titre en h1 et l’introduction', async () => {
    const wrapper = await mountInfos()

    const header = wrapper.get('.page-hero')
    expect(header.get('.eyebrow').text()).toBe('Samedi 17 avril 2027 · Bessèges (Gard)')
    expect(wrapper.findAll('h1').map(title => title.text())).toEqual(['Infos pratiques'])
    expect(header.get('p').text()).toContain('préparer votre venue')
  })

  it('INF-05 : une introduction vide n’est pas affichée', async () => {
    const wrapper = await mountInfos([], { 'infos.page': { intro: '' } })

    expect(wrapper.find('.page-hero p').exists()).toBe(false)
  })

  it('INF-06 : avec les deux sections visibles, l’en-tête propose un raccourci vers chacune', async () => {
    const wrapper = await mountInfos()

    const links = wrapper.findAll('nav[aria-label="Sur cette page"] a')
    expect(links.map(link => link.attributes('href'))).toEqual(['#pratiques', '#faq'])
    expect(links.map(link => link.text())).toEqual(['Sur place', 'Questions fréquentes'])
  })

  it('INF-06 : avec une seule section rendue, pas de raccourcis', async () => {
    const faqHidden = await mountInfos(['infos.faq'])
    const faqEmpty = await mountInfos([], { 'infos.faq': { items: [] } })

    expect(faqHidden.find('nav[aria-label="Sur cette page"]').exists()).toBe(false)
    expect(faqEmpty.find('nav[aria-label="Sur cette page"]').exists()).toBe(false)
  })

  it('INF-01 : les sections suivent les règles communes (ancre, h2, fonds alternés, section masquée absente)', async () => {
    const both = await mountInfos()
    const faqOnly = await mountInfos(['infos.pratiques'])

    expect(both.findAll('section.page-section').map(section => [section.attributes('id'), section.classes().find(name => name.startsWith('page-section--'))]))
      .toEqual([['pratiques', 'page-section--background'], ['faq', 'page-section--neutral']])
    expect(both.get('#faq h2').text()).toBe('Questions fréquentes')
    expect(faqOnly.find('#pratiques').exists()).toBe(false)
    expect(faqOnly.get('#faq').classes()).toContain('page-section--background')
  })

  it('INF-02 : avec ses deux sections masquées, la page garde son en-tête', async () => {
    const wrapper = await mountInfos(['infos.pratiques', 'infos.faq'])

    expect(wrapper.find('h1').exists()).toBe(true)
    expect(wrapper.find('section.page-section').exists()).toBe(false)
  })

  it('INF-07 : la section Sur place affiche ses blocs', async () => {
    const wrapper = await mountInfos()

    expect(wrapper.findAll('#pratiques .info-card')).toHaveLength(6)
  })

  it('INF-10 : la section Questions fréquentes affiche ses questions', async () => {
    const wrapper = await mountInfos()

    expect(wrapper.findAll('#faq details').length).toBeGreaterThan(0)
  })
})
