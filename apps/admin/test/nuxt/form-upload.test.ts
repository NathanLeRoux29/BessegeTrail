import { mountSuspended } from '@nuxt/test-utils/runtime'
import { describe, expect, it } from 'vitest'
import { FormUpload } from '#components'
import type { UploadField } from '#bessege/content/forms'

const imageField: UploadField = { type: 'image', path: 'image', label: 'Image (facultative)', upload: 'image' }

function mountUpload(field: UploadField, modelValue: string | { src: string, alt?: string, width?: number, height?: number, size?: number }, issues: { path: string, message: string }[] = []) {
  return mountSuspended(FormUpload, { props: { id: 'image', field, blockKey: 'home.presentation', modelValue, issues } })
}

describe('FormUpload', () => {
  it('EDI-14 : une image affiche sa miniature, le bouton « Remplacer » et son texte alternatif', async () => {
    const wrapper = await mountUpload(imageField, { src: '/uploads/images/abc-960.webp', alt: 'Coureur au bord d’un lac', width: 1600, height: 1067 })

    expect(wrapper.get('legend').text()).toBe('Image (facultative)')
    expect(wrapper.get('img').attributes()).toMatchObject({ src: '/uploads/images/abc-960.webp', alt: '' })
    expect(wrapper.get('button').text()).toContain('Remplacer')
    expect((wrapper.get('input[type="text"]').element as HTMLInputElement).value).toBe('Coureur au bord d’un lac')
    expect(wrapper.get('label[for="image-alt"]').text()).toContain('Texte alternatif')
    expect(wrapper.find('progress').exists()).toBe(false)
  })

  it('EDI-14 : sans image, un bouton pour en choisir une, et pas de texte alternatif à saisir', async () => {
    const wrapper = await mountUpload(imageField, { src: '', alt: '', width: 0, height: 0 })

    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.get('button').text()).toContain('Choisir une image')
    expect(wrapper.find('input[type="text"]').exists()).toBe(false)
  })

  it('CNT-24 : l’erreur du texte alternatif s’affiche sous son champ', async () => {
    const wrapper = await mountUpload(imageField, { src: '/uploads/images/abc-960.webp', alt: '', width: 1, height: 1 }, [{ path: 'alt', message: 'Le texte alternatif est obligatoire' }])

    expect(wrapper.get('#image-alt-erreur').text()).toBe('Le texte alternatif est obligatoire')
  })

  it('EDI-14 : une image décorative n’a pas de texte alternatif', async () => {
    const wrapper = await mountUpload({ type: 'image', path: 'image', label: 'Image de fond', upload: 'image' }, { src: '/demo/images/banniere-960.webp', width: 1600, height: 900 })

    expect(wrapper.find('input[type="text"]').exists()).toBe(false)
  })

  it('un fichier affiche son nom et sa taille', async () => {
    const wrapper = await mountUpload({ type: 'file', path: 'rules', label: 'Règlement (PDF)', upload: 'pdf' }, { src: '/uploads/fichiers/abc.pdf', size: 245_760 })

    expect(wrapper.text()).toContain('abc.pdf')
    expect(wrapper.text()).toContain('240 ko')
    expect(wrapper.get('a').attributes('href')).toBe('/uploads/fichiers/abc.pdf')
  })
})
