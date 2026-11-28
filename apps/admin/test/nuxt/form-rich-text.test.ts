import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { FormRichText } from '#components'

describe('FormRichText', () => {
  it('EDI-15 : la barre d’outils n’a que gras, italique, lien, listes et titre', async () => {
    const wrapper = await mountSuspended(FormRichText, { props: { id: 'texte', field: { type: 'rich', path: 'text', label: 'Texte' }, modelValue: '<p>Bonjour</p>' } })

    expect(wrapper.get('[role="toolbar"]').attributes('aria-label')).toBe('Mise en forme : Texte')
    expect(wrapper.findAll('[role="toolbar"] button').map(button => button.attributes('aria-label'))).toEqual(['Gras', 'Italique', 'Lien', 'Liste à puces', 'Liste numérotée', 'Intertitre'])
  })

  it('EDI-15 : le texte s’édite dans une zone nommée par son libellé', async () => {
    const wrapper = await mountSuspended(FormRichText, { props: { id: 'texte', field: { type: 'rich', path: 'text', label: 'Texte' }, modelValue: '<p>Bonjour</p>' } })

    const editor = wrapper.get('[contenteditable="true"]')
    expect(editor.attributes()).toMatchObject({ 'role': 'textbox', 'aria-multiline': 'true', 'aria-labelledby': 'texte-libelle' })
    expect(editor.html()).toContain('<p>Bonjour</p>')
    expect(wrapper.get('#texte-libelle').text()).toBe('Texte')
  })
})
