import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { AppButton } from '#components'

const label = { default: () => 'S’inscrire' }

describe('AppButton', () => {
  it.each(['primary', 'secondary', 'outline'] as const)('THM-03 : la variante %s reçoit sa classe', async (variant) => {
    const button = await mountSuspended(AppButton, { props: { variant }, slots: label })

    expect(button.classes()).toContain(`button--${variant}`)
    expect(button.text()).toBe('S’inscrire')
  })

  it('THM-03 : la variante primaire est celle par défaut', async () => {
    const button = await mountSuspended(AppButton, { slots: label })

    expect(button.classes()).toContain('button--primary')
  })

  it('THM-03 : la taille compacte (barres du back-office) garde la variante', async () => {
    const button = await mountSuspended(AppButton, { props: { variant: 'outline', compact: true }, slots: label })

    expect(button.classes()).toEqual(expect.arrayContaining(['button--outline', 'button--compact']))
  })

  it('THM-03 : sans destination, c’est un <button type="button">', async () => {
    const button = await mountSuspended(AppButton, { slots: label })

    expect(button.element.tagName).toBe('BUTTON')
    expect(button.attributes('type')).toBe('button')
  })

  it('THM-03 : avec une destination, c’est un lien', async () => {
    const button = await mountSuspended(AppButton, { props: { to: '/infos-pratiques' }, slots: label })

    expect(button.element.tagName).toBe('A')
    expect(button.attributes('href')).toBe('/infos-pratiques')
  })

  it('EPR-05 / INF-09 : un fichier à télécharger est un lien simple, sans le routeur, qui garde son nom de fichier', async () => {
    const button = await mountSuspended(AppButton, {
      props: { to: '/demo/fichiers/trail-40.gpx', external: true },
      attrs: { download: 'trail-de-besseges-40km.gpx' },
      slots: label,
    })

    expect(button.findComponent({ name: 'NuxtLink' }).exists()).toBe(false)
    expect(button.attributes()).toMatchObject({ href: '/demo/fichiers/trail-40.gpx', download: 'trail-de-besseges-40km.gpx' })
  })

  it('un lien vers un autre site (https:, mailto:) est un lien simple', async () => {
    const button = await mountSuspended(AppButton, { props: { to: 'https://inscription.example.org' }, slots: label })

    expect(button.findComponent({ name: 'NuxtLink' }).exists()).toBe(false)
    expect(button.attributes('href')).toBe('https://inscription.example.org')
  })

  it('une page du site passe par le routeur (NuxtLink)', async () => {
    const button = await mountSuspended(AppButton, { props: { to: '/infos-pratiques' }, slots: label })

    expect(button.findComponent({ name: 'NuxtLink' }).exists()).toBe(true)
  })

  it('THM-03 : une variante inconnue est refusée', () => {
    const { validator } = (AppButton as unknown as { props: { variant: { validator: (value: unknown) => boolean } } }).props.variant

    expect(validator('primary')).toBe(true)
    expect(validator('danger')).toBe(false)
  })
})
