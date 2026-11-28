import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { RacePage } from '#components'
import { visibleRaces } from '../../shared/content/races'
import { contentWith } from '../fixtures'

const race = visibleRaces(contentWith())[0]!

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
})
