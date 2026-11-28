import { describe, expect, it } from 'vitest'
import { previewContent } from '../shared/content/preview'
import { contentWith } from './fixtures'

describe('contenu de l’aperçu', () => {
  it('EDI-04 : la copie de travail remplace la version publiée des blocs de la page', () => {
    const published = contentWith()
    const working = { 'home.presentation': { ...published['home.presentation'], title: 'Titre du brouillon' } }

    const content = previewContent(published, working)

    expect(content['home.presentation'].title).toBe('Titre du brouillon')
    expect(content['home.contact']).toBe(published['home.contact'])
  })

  it('EDI-04 : les champs absents de la copie de travail prennent leur valeur par défaut', () => {
    const content = previewContent(contentWith(), { 'home.contact': { visible: true } })

    expect(content['home.contact']).toEqual({ visible: true, title: 'Contact', text: '' })
  })

  it('EDI-05 : un bloc invalide pendant la saisie garde sa dernière version valide', () => {
    const current = previewContent(contentWith(), { 'home.contact': { visible: true, title: 'Écrivez-nous' } })

    const content = previewContent(current, { 'home.contact': { visible: true, title: 'x'.repeat(81) } })

    expect(content['home.contact'].title).toBe('Écrivez-nous')
  })

  it('un bloc inconnu est ignoré', () => {
    const published = contentWith()

    expect(previewContent(published, { 'home.inconnu': { title: 'x' } })).toEqual(published)
  })
})
