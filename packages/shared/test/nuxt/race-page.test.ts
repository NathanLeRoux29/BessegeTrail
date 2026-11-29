import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { RacePage } from '#components'
import { visibleRaces } from '../../shared/content/races'
import { contentWith } from '../fixtures'

const races = visibleRaces(contentWith())
const race = races[0]!

function mountRace(overrides: Partial<typeof race> = {}) {
  return mountSuspended(RacePage, { props: { race: { ...race, ...overrides }, eventName: 'Trail de Bessèges' } })
}

describe('RacePage', () => {
  it('EPR-01 : la bannière affiche l’image de l’épreuve et son nom en h1', async () => {
    const wrapper = await mountRace()

    expect(wrapper.findAll('h1').map(title => title.text())).toEqual(['La Cévenole'])
    expect(wrapper.get('.race-hero img').attributes()).toMatchObject({ src: race.image.src, alt: '', fetchpriority: 'high' })
    expect(wrapper.get('.race-hero .eyebrow').text()).toBe('Trail · 40 km')
  })

  it('EPR-02 : les chiffres clés sont affichés, un chiffre vide ne l’est pas', async () => {
    const full = await mountRace()
    const partial = await mountRace({ elevationGain: null, price: '' })

    expect(full.findAll('.figure-card')).toHaveLength(4)
    expect(full.get('.figure-card').text().replace(/\s+/g, ' ')).toBe('Distance 40 km')
    expect(partial.findAll('.figure-card span').map(label => label.text())).toEqual(['Distance', 'Départ samedi 17 avril'])
  })

  it('EPR-03 : la description mise en forme et le bloc « Informations complémentaires »', async () => {
    const wrapper = await mountRace()

    expect(wrapper.get('.race-description strong').text()).toBe('40 km et 1 900 m de dénivelé positif')
    expect(wrapper.get('.extra-box h2').text()).toBe('Informations complémentaires')
    expect(wrapper.findAll('.extra-box li')).toHaveLength(3)
  })

  it('EPR-03 : sans informations complémentaires, pas de bloc vide', async () => {
    const wrapper = await mountRace({ extra: '' })

    expect(wrapper.find('.extra-box').exists()).toBe(false)
  })

  it('EPR-04 : le tracé et le profil, chacun avec son texte alternatif', async () => {
    const wrapper = await mountRace()

    const images = wrapper.findAll('.maps img')
    expect(images.map(image => image.attributes('alt'))).toEqual([race.route.alt, race.profile.alt])
    expect(wrapper.findAll('.maps figcaption').map(caption => caption.text())).toEqual(['Tracé', 'Profil'])
  })

  it('EPR-04 : une image absente n’est pas affichée, sans emplacement vide', async () => {
    const empty = { src: '', alt: '', width: 0, height: 0 }
    const withoutProfile = await mountRace({ profile: empty })
    const withoutBoth = await mountRace({ profile: empty, route: empty })

    expect(withoutProfile.findAll('.maps figure')).toHaveLength(1)
    expect(withoutBoth.find('.maps').exists()).toBe(false)
  })

  it('EPR-05 : avec un GPX, un bouton « Télécharger le GPX » au nom de fichier lisible', async () => {
    const wrapper = await mountRace()

    const link = wrapper.get('a[download]')
    expect(link.attributes()).toMatchObject({ href: race.gpx.src, download: 'trail-de-besseges-40km.gpx' })
    expect(link.text()).toBe('Télécharger le GPX')
  })

  it('EPR-05 : sans GPX, pas de bouton', async () => {
    const wrapper = await mountRace({ gpx: { src: '', size: 0 } })

    expect(wrapper.find('a[download]').exists()).toBe(false)
  })

  it('EPR-06 / EPR-08 : le bouton « S’inscrire » ouvre le lien d’inscription dans un nouvel onglet, avec un libellé explicite', async () => {
    const wrapper = await mountRace({ registerUrl: 'https://inscription.example.org/cevenole' })

    const button = wrapper.get('a.button--primary')
    expect(button.attributes()).toMatchObject({ href: 'https://inscription.example.org/cevenole', target: '_blank', rel: 'noopener' })
    expect(button.text().replace(/\s+/g, ' ')).toBe('S’inscrire : La Cévenole (nouvel onglet)')
  })

  it('EPR-06 : sans lien d’inscription, pas de bouton mais une note', async () => {
    const wrapper = await mountRace({ registerUrl: '' })

    expect(wrapper.find('a.button--primary').exists()).toBe(false)
    expect(wrapper.get('.race-aside .note').text()).toBe('Les inscriptions ouvriront prochainement.')
  })

  it('EPR-07 / EPR-08 : le bouton « Voir les résultats » n’est affiché qu’avec son lien, dans un nouvel onglet', async () => {
    const without = await mountRace({ resultsUrl: '' })
    const withResults = await mountRace({ resultsUrl: 'https://resultats.example.org/cevenole' })

    expect(without.find('a.button--secondary').exists()).toBe(false)
    const button = withResults.get('a.button--secondary')
    expect(button.attributes()).toMatchObject({ href: 'https://resultats.example.org/cevenole', target: '_blank', rel: 'noopener' })
    expect(button.text().replace(/\s+/g, ' ')).toBe('Voir les résultats : La Cévenole (nouvel onglet)')
  })

  it('SOC-27 : les clics sur « S’inscrire » et « Voir les résultats » sont des événements, avec le nom de l’épreuve', async () => {
    const wrapper = await mountRace({ registerUrl: 'https://inscription.example.org/cevenole', resultsUrl: 'https://resultats.example.org/cevenole' })

    expect(wrapper.get('a.button--primary').attributes()).toMatchObject({ 'data-umami-event': 'inscription', 'data-umami-event-epreuve': 'La Cévenole' })
    expect(wrapper.get('a.button--secondary').attributes()).toMatchObject({ 'data-umami-event': 'resultats', 'data-umami-event-epreuve': 'La Cévenole' })
  })

  it('EPR-09 : un lien « Toutes les épreuves » mène à la section des épreuves de l’accueil', async () => {
    const wrapper = await mountRace()

    const link = wrapper.get('a.breadcrumb')
    expect(link.attributes('href')).toBe('/#epreuves')
    expect(link.text()).toBe('Toutes les épreuves')
  })

  it('EPR-10 : des liens mènent à l’épreuve précédente et à la suivante', async () => {
    const wrapper = await mountSuspended(RacePage, { props: { race: races[1]!, previous: races[0]!, next: races[2]!, eventName: 'Trail de Bessèges' } })

    const nav = wrapper.get('nav[aria-label="Autres épreuves"]')
    const links = nav.findAll('a')
    expect(links.map(link => link.attributes('href'))).toEqual(['/epreuves/trail-40', '/epreuves/trail-13'])
    expect(links.map(link => link.text().replace(/\s+/g, ' '))).toEqual(['← Épreuve précédente La Cévenole', 'Épreuve suivante → La Bességeoise'])
    expect(nav.findAll('[aria-hidden="true"]').map(arrow => arrow.text().trim())).toEqual(['←', '→'])
  })

  it('EPR-10 : sans épreuve voisine, pas de lien ni de navigation vide', async () => {
    const first = await mountSuspended(RacePage, { props: { race: races[0]!, next: races[1]!, eventName: 'Trail de Bessèges' } })
    const alone = await mountRace()

    expect(first.findAll('nav[aria-label="Autres épreuves"] a')).toHaveLength(1)
    expect(alone.find('nav[aria-label="Autres épreuves"]').exists()).toBe(false)
  })
})
