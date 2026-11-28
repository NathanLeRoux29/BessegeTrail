import { describe, expect, it } from 'vitest'
import { gpxFileName, raceFigures, visibleRaces } from '../shared/content/races'
import { contentWith } from './fixtures'

describe('visibleRaces', () => {
  it('ACC-14 : les épreuves visibles suivent l’ordre défini (trail 40, 20, 13 km, randonnée, marche solidaire)', () => {
    expect(visibleRaces(contentWith()).map(race => race.slug))
      .toEqual(['trail-40', 'trail-20', 'trail-13', 'randonnee', 'marche-solidaire'])
  })

  it('ACC-16 : une épreuve masquée n’est pas dans la liste', () => {
    const races = visibleRaces(contentWith(['race.trail-20', 'race.randonnee']))

    expect(races.map(race => race.slug)).toEqual(['trail-40', 'trail-13', 'marche-solidaire'])
    expect(races[0]).toMatchObject({ slug: 'trail-40', name: 'La Cévenole', distance: 40, type: 'Trail' })
  })
})

describe('raceFigures', () => {
  const race = visibleRaces(contentWith())[0]!

  it('EPR-02 : distance, dénivelé positif, date et heure de départ, tarif', () => {
    expect(raceFigures(race)).toEqual([
      { label: 'Distance', value: '40 km' },
      { label: 'Dénivelé positif', value: '1 900 m' },
      { label: 'Départ samedi 17 avril', value: '7 h 30' },
      { label: 'Tarif', value: '35 € en ligne' },
    ])
  })

  it('EPR-02 : un chiffre clé vide n’est pas affiché', () => {
    expect(raceFigures({ ...race, distance: null, elevationGain: null, price: '' }))
      .toEqual([{ label: 'Départ samedi 17 avril', value: '7 h 30' }])
  })

  it('EPR-02 : un départ sans virgule reste entier', () => {
    expect(raceFigures({ ...race, start: '7 h 30', distance: null, elevationGain: null, price: '' }))
      .toEqual([{ label: 'Départ', value: '7 h 30' }])
  })
})

describe('gpxFileName', () => {
  const race = visibleRaces(contentWith())[0]!

  it('EPR-05 : le GPX est téléchargé avec un nom lisible', () => {
    expect(gpxFileName('Trail de Bessèges', race)).toBe('trail-de-besseges-40km.gpx')
  })

  it('EPR-05 : sans distance, le nom reprend l’épreuve', () => {
    expect(gpxFileName('Trail de Bessèges', { ...race, distance: null })).toBe('trail-de-besseges-trail-40.gpx')
  })

  it('EPR-05 : une distance décimale garde un nom de fichier sûr', () => {
    expect(gpxFileName('Trail de Bessèges', { ...race, distance: 13.5 })).toBe('trail-de-besseges-13-5km.gpx')
  })
})
