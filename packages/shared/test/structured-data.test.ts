import { describe, expect, it } from 'vitest'
import { faqJsonLd, htmlToText, jsonLdScript } from '../shared/content/structured-data'
import { contentWith } from './fixtures'

describe('htmlToText', () => {
  it('INF-12 : un texte mis en forme devient du texte brut', () => {
    expect(htmlToText('<p>Oui, au <strong>gymnase</strong>&nbsp;:</p><ul><li>douches</li><li>vestiaires</li></ul>'))
      .toBe('Oui, au gymnase : douches vestiaires')
    expect(htmlToText('<p>Tarif &lt; 30 € &amp; t-shirt</p>')).toBe('Tarif < 30 € & t-shirt')
  })
})

describe('faqJsonLd', () => {
  it('INF-12 : chaque question visible et sa réponse en texte brut', () => {
    const faq = { ...contentWith()['infos.faq'], items: [{ question: 'Y a-t-il des douches ?', answer: '<p>Oui, au <strong>gymnase</strong>.</p>' }] }

    expect(faqJsonLd(faq)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      'mainEntity': [{
        '@type': 'Question',
        'name': 'Y a-t-il des douches ?',
        'acceptedAnswer': { '@type': 'Answer', 'text': 'Oui, au gymnase.' },
      }],
    })
  })

  it('INF-12 : une FAQ masquée ou vide n’a pas de données structurées', () => {
    expect(faqJsonLd({ ...contentWith()['infos.faq'], visible: false })).toBeNull()
    expect(faqJsonLd({ ...contentWith()['infos.faq'], items: [] })).toBeNull()
  })
})

describe('jsonLdScript', () => {
  it('un « < » est échappé : une réponse ne peut pas fermer la balise script', () => {
    const script = jsonLdScript({ text: '</script><script>alert(1)</script>' })

    expect(script).not.toContain('</script>')
    expect(JSON.parse(script)).toEqual({ text: '</script><script>alert(1)</script>' })
  })
})
