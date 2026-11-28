import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { PracticalSection } from '#components'
import { contentWith } from '../fixtures'

const block = contentWith()['infos.pratiques']

function mountPractical(overrides: Partial<typeof block> = {}) {
  return mountSuspended(PracticalSection, { props: { block: { ...block, ...overrides }, anchor: 'pratiques', background: 'background' } })
}

describe('PracticalSection', () => {
  it('INF-07 : un bloc par information, avec son icône, son titre et son texte', async () => {
    const wrapper = await mountPractical()

    const cards = wrapper.findAll('.info-card')
    expect(cards).toHaveLength(block.items.length)
    expect(cards[0]!.get('h3').text()).toBe(block.items[0]!.title)
    expect(cards[0]!.get('p').text()).toBe(block.items[0]!.text)
    expect(cards[0]!.get('.info-icon svg').attributes('aria-hidden')).toBe('true')
    expect(cards.map(card => card.get('.info-icon').attributes('data-icon'))).toEqual(block.items.map(item => item.icon))
  })

  it('INF-08 : l’adresse du départ et le lien « Voir sur la carte », dans un nouvel onglet', async () => {
    const wrapper = await mountPractical()

    expect(wrapper.get('address').text()).toBe(block.address)
    const map = wrapper.get(`a[href="${block.mapUrl}"]`)
    expect(map.attributes()).toMatchObject({ target: '_blank', rel: 'noopener' })
    expect(map.text()).toBe('Voir sur la carte (nouvel onglet)')
  })

  it('INF-08 : sans adresse ni lien de carte, rien n’est affiché', async () => {
    const wrapper = await mountPractical({ address: '', mapUrl: '' })

    expect(wrapper.find('address').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Voir sur la carte')
  })

  it('INF-09 : avec un règlement PDF, un bouton de téléchargement indique sa taille', async () => {
    const wrapper = await mountPractical({ rules: { src: '/uploads/reglement.pdf', size: 2_400_000 } })

    const rules = wrapper.get('a[href="/uploads/reglement.pdf"]')
    expect(rules.attributes('download')).toBeDefined()
    expect(rules.text()).toBe('Télécharger le règlement (PDF, 2,4 Mo)')
  })

  it('INF-09 : sans règlement, pas de bouton ; sans rien, pas de pied de section', async () => {
    const withoutRules = await mountPractical({ rules: { src: '', size: 0 } })
    const empty = await mountPractical({ rules: { src: '', size: 0 }, address: '', mapUrl: '' })

    expect(withoutRules.text()).not.toContain('Télécharger le règlement')
    expect(empty.find('.info-footer').exists()).toBe(false)
  })
})
