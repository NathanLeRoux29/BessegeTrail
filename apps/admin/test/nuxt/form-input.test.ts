import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { FormInput } from '#components'
import type { FieldConstraints, InputField, SelectField, ToggleField } from '#bessege/content/forms'

interface InputProps {
  field: InputField | ToggleField | SelectField
  modelValue?: unknown
  constraints?: FieldConstraints
  error?: string
}

function mountInput(props: InputProps) {
  return mountSuspended(FormInput, { props: { id: 'champ', modelValue: '', constraints: { required: false }, ...props } })
}

describe('FormInput', () => {
  it('EDI-10 : le champ a son libellé, et son texte d’aide relié au champ', async () => {
    const wrapper = await mountInput({ field: { type: 'text', path: 'title', label: 'Titre', help: 'Affiché en haut de la section.' } })

    expect(wrapper.get('label[for="champ"]').text()).toBe('Titre')
    expect(wrapper.get('#champ-aide').text()).toBe('Affiché en haut de la section.')
    expect(wrapper.get('input#champ').attributes('aria-describedby')).toBe('champ-aide')
  })

  it('CNT-03 : un champ obligatoire est signalé, sa longueur est comptée', async () => {
    const wrapper = await mountInput({ field: { type: 'text', path: 'title', label: 'Titre' }, modelValue: 'Galerie', constraints: { required: true, maxLength: 80 } })

    expect(wrapper.get('label').text()).toContain('obligatoire')
    expect(wrapper.get('.counter').text()).toBe('7 / 80')
  })

  it('CNT-03 : la limite technique d’un lien (500) n’est pas comptée', async () => {
    const wrapper = await mountInput({ field: { type: 'text', path: 'target', label: 'Destination' }, modelValue: '/#presentation', constraints: { required: false, maxLength: 500 } })

    expect(wrapper.find('.counter').exists()).toBe(false)
  })

  it('EDI-11 : l’erreur s’affiche sous le champ, en français, et le champ est marqué invalide', async () => {
    const wrapper = await mountInput({ field: { type: 'text', path: 'title', label: 'Titre', help: 'Aide.' }, error: 'Ce champ est obligatoire' })

    expect(wrapper.get('#champ-erreur').text()).toBe('Ce champ est obligatoire')
    expect(wrapper.get('input').attributes()).toMatchObject({ 'aria-invalid': 'true', 'aria-describedby': 'champ-aide champ-erreur' })
  })

  it('EDI-16 : le lien « Tester le lien » suit la valeur saisie et ouvre un nouvel onglet', async () => {
    const wrapper = await mountInput({ field: { type: 'url', path: 'cta.url', label: 'Lien du bouton' }, modelValue: 'https://www.example.org' })

    const link = wrapper.get('a')
    expect(link.text()).toContain('Tester le lien')
    expect(link.attributes()).toMatchObject({ href: 'https://www.example.org', target: '_blank', rel: 'noopener' })

    await wrapper.setProps({ modelValue: 'https://inscription.example.org/trail' })
    expect(wrapper.get('a').attributes('href')).toBe('https://inscription.example.org/trail')
  })

  it('EDI-16 : sans lien valide, pas de lien à tester', async () => {
    const wrapper = await mountInput({ field: { type: 'url', path: 'cta.url', label: 'Lien du bouton' }, modelValue: 'javascript:alert(1)' })

    expect(wrapper.find('a').exists()).toBe(false)
  })

  it('SOC-02 : un champ propose des valeurs (liste de suggestions), sans en imposer', async () => {
    const wrapper = await mountInput({ field: { type: 'text', path: 'target', label: 'Destination', suggestions: [['/infos-pratiques', 'Infos pratiques'], ['/#galerie', 'Accueil › Galerie']] } })

    expect(wrapper.get('input').attributes('list')).toBe('champ-suggestions')
    expect(wrapper.findAll('#champ-suggestions option').map(option => [option.attributes('value'), option.attributes('label')])).toEqual([['/infos-pratiques', 'Infos pratiques'], ['/#galerie', 'Accueil › Galerie']])
  })

  it('la saisie met à jour la valeur ; un nombre vide vaut null', async () => {
    const text = await mountInput({ field: { type: 'text', path: 'title', label: 'Titre' } })
    await text.get('input').setValue('Contact')
    expect(text.emitted('update:modelValue')?.at(-1)).toEqual(['Contact'])

    const number = await mountInput({ field: { type: 'number', path: 'distance', label: 'Distance (km)' }, modelValue: 40 })
    await number.get('input').setValue('')
    expect(number.emitted('update:modelValue')?.at(-1)).toEqual([null])
    await number.get('input').setValue('13.5')
    expect(number.emitted('update:modelValue')?.at(-1)).toEqual([13.5])
  })

  it('un interrupteur et une liste de choix', async () => {
    const toggle = await mountInput({ field: { type: 'toggle', path: 'showCountdown', label: 'Afficher le compte à rebours' }, modelValue: true })
    expect(toggle.get('input[type="checkbox"]').attributes('role')).toBe('switch')
    await toggle.get('input').setValue(false)
    expect(toggle.emitted('update:modelValue')?.at(-1)).toEqual([false])

    const select = await mountInput({ field: { type: 'select', path: 'type', label: 'Type', options: [['Trail', 'Trail'], ['Marche', 'Marche']] }, modelValue: 'Trail' })
    await select.get('select').setValue('Marche')
    expect(select.emitted('update:modelValue')?.at(-1)).toEqual(['Marche'])
  })
})
