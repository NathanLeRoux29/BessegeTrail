import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { LegalPage } from '#components'
import { contentWith } from '../fixtures'

const content = contentWith()

describe('LegalPage', () => {
  it.each(['page.mentions-legales', 'page.confidentialite'] as const)('SOC-08 : %s affiche son titre en h1 et son texte mis en forme', async (key) => {
    const page = content[key]
    const wrapper = await mountSuspended(LegalPage, { props: { page } })

    expect(wrapper.findAll('h1').map(title => title.text())).toEqual([page.title])
    expect(wrapper.find('.rich-text h2').exists()).toBe(true)
    expect(wrapper.find('.rich-text p').exists()).toBe(true)
  })

  it('SOC-08 : titres, paragraphes, listes et liens du texte sont affichés', async () => {
    const wrapper = await mountSuspended(LegalPage, {
      props: { page: { title: 'Mentions légales', text: '<h3>Contact</h3><p>Écrire à <a href="mailto:contact@trail-besseges.fr">l’association</a>.</p><ul><li>Hébergeur</li></ul>', seo: { title: '', description: '' } } },
    })

    expect(wrapper.get('.rich-text h2').text()).toBe('Contact')
    expect(wrapper.get('.rich-text a').attributes('href')).toBe('mailto:contact@trail-besseges.fr')
    expect(wrapper.get('.rich-text li').text()).toBe('Hébergeur')
  })
})
