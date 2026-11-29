import { describe, expect, it } from 'vitest'
import { statsAttributes, statsEvents, umamiScript } from '../shared/content/stats'

describe('statistiques de visite (Umami)', () => {
  it('SOC-26 : sans configuration (dev, préprod), aucun script de statistiques', () => {
    expect(umamiScript('', '')).toBeNull()
    expect(umamiScript('https://stats.trail-besseges.fr', '')).toBeNull()
    expect(umamiScript('', 'site-id')).toBeNull()
  })

  it('SOC-26 : en production, le script Umami du serveur de statistiques, chargé sans bloquer', () => {
    expect(umamiScript('https://stats.trail-besseges.fr/', '5e1c0f2a')).toEqual({
      'src': 'https://stats.trail-besseges.fr/script.js',
      'defer': true,
      'data-website-id': '5e1c0f2a',
    })
  })

  it('SOC-27 : un clic sur un bouton d’inscription ou de résultats est un événement, avec le nom de l’épreuve', () => {
    expect(statsAttributes('register', 'La Cévenole')).toEqual({ 'data-umami-event': statsEvents.register, 'data-umami-event-epreuve': 'La Cévenole' })
    expect(statsAttributes('results', 'La Cévenole')).toEqual({ 'data-umami-event': statsEvents.results, 'data-umami-event-epreuve': 'La Cévenole' })
    expect(statsEvents).toEqual({ register: 'inscription', results: 'resultats' })
  })
})
