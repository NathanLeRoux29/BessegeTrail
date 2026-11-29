import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { FormRichText } from '#components'

describe('FormRichText', () => {
  it('EDI-15 : la barre d’outils n’a que gras, italique, lien, listes et titre', async () => {
    const wrapper = await mountSuspended(FormRichText, { props: { id: 'texte', field: { type: 'rich', path: 'text', label: 'Texte' }, modelValue: '<p>Bonjour</p>' } })

    expect(wrapper.get('[role="toolbar"]').attributes('aria-label')).toBe('Mise en forme : Texte')
    const buttons = wrapper.findAll('[role="toolbar"] button')
    expect(buttons.map(button => button.get('.visually-hidden').text())).toEqual(['Gras', 'Italique', 'Lien', 'Liste à puces', 'Liste numérotée', 'Intertitre'])
    // EDI-24 : nom accessible tiré du contenu, sans aria-label qui contredirait le texte visible.
    expect(buttons.every(button => button.attributes('aria-label') === undefined)).toBe(true)
  })

  it('EDI-15 : le texte s’édite dans une zone nommée par son libellé', async () => {
    const wrapper = await mountSuspended(FormRichText, { props: { id: 'texte', field: { type: 'rich', path: 'text', label: 'Texte' }, modelValue: '<p>Bonjour</p>' } })

    const editor = wrapper.get('[contenteditable="true"]')
    expect(editor.attributes()).toMatchObject({ 'role': 'textbox', 'aria-multiline': 'true', 'aria-labelledby': 'texte-libelle' })
    expect(editor.html()).toContain('<p>Bonjour</p>')
    expect(wrapper.get('#texte-libelle').text()).toBe('Texte')
  })
})
