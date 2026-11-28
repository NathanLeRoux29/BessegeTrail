import { describe, expect, it } from 'vitest'
import { eventJsonLd, faqJsonLd, htmlToText, jsonLdScript, raceJsonLd } from '../shared/content/structured-data'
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

describe('eventJsonLd', () => {
  const origin = 'https://trail-besseges.fr'

  it('SOC-24 : l’accueil décrit l’événement : nom, date, lieu, organisateur et URL d’inscription', () => {
    const content = contentWith()

    expect(eventJsonLd(content, origin)).toEqual({
      '@context': 'https://schema.org',
      '@type': 'SportsEvent',
      'name': 'Trail de Bessèges',
      'url': 'https://trail-besseges.fr/',
      'startDate': '2027-04-17T07:30:00+02:00',
      'eventStatus': 'https://schema.org/EventScheduled',
      'eventAttendanceMode': 'https://schema.org/OfflineEventAttendanceMode',
      'location': { '@type': 'Place', 'name': 'Bessèges (Gard)', 'address': content['infos.pratiques'].address },
      'organizer': { '@type': 'Organization', 'name': 'Association Horizon Cévennes', 'email': 'contact@trail-besseges.fr' },
      'offers': { '@type': 'Offer', 'url': content.settings.registerUrl },
      'image': 'https://trail-besseges.fr/demo/images/banniere-1600.webp',
    })
  })

  it('SOC-24 : un champ non renseigné n’est pas publié', () => {
    const content = contentWith([], {
      'settings': { startDate: '', place: '', registerUrl: '' },
      'footer': { association: '' },
      'infos.pratiques': { address: '' },
      'home.hero': { image: { src: '', width: 0, height: 0 } },
    })

    expect(Object.keys(eventJsonLd(content, origin))).toEqual(['@context', '@type', 'name', 'url', 'eventStatus', 'eventAttendanceMode', 'organizer'])
  })
})

describe('raceJsonLd', () => {
  it('EPR-13 : chaque épreuve est un SportsEvent rattaché à l’événement principal', () => {
    const content = contentWith()

    expect(raceJsonLd(content, 'trail-40', 'https://trail-besseges.fr')).toMatchObject({
      '@type': 'SportsEvent',
      'name': 'La Cévenole',
      'url': 'https://trail-besseges.fr/epreuves/trail-40',
      'startDate': '2027-04-17',
      'image': 'https://trail-besseges.fr/demo/images/epreuve-trail-40-1600.webp',
      'offers': { '@type': 'Offer', 'url': content['race.trail-40'].registerUrl },
      'superEvent': { '@type': 'SportsEvent', 'name': 'Trail de Bessèges', 'url': 'https://trail-besseges.fr/' },
    })
  })
})
