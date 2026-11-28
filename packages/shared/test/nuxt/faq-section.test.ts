import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { FaqSection } from '#components'
import { contentWith } from '../fixtures'

const block = contentWith()['infos.faq']

describe('FaqSection', () => {
  it('INF-10 / INF-11 : une question dépliable par entrée, en details/summary, fermée par défaut', async () => {
    const wrapper = await mountSuspended(FaqSection, { props: { block, anchor: 'faq', background: 'neutral' } })

    const items = wrapper.findAll('.faq-list details')
    expect(items).toHaveLength(block.items.length)
    expect(items.map(item => item.get('summary').text())).toEqual(block.items.map(item => item.question))
    expect(items.every(item => item.attributes('open') === undefined)).toBe(true)
  })

  it('INF-10 : chaque réponse est un texte mis en forme', async () => {
    const wrapper = await mountSuspended(FaqSection, {
      props: { block: { ...block, items: [{ question: 'Y a-t-il des douches ?', answer: '<p>Oui, au <strong>gymnase</strong>.</p>' }] }, anchor: 'faq', background: 'neutral' },
    })

    expect(wrapper.get('details .rich-text strong').text()).toBe('gymnase')
  })
})
