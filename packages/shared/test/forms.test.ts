import { z } from 'zod'
import { describe, expect, it } from 'vitest'
import { blockSchemas } from '../shared/content/blocks'
import { appendListItem, fieldConstraints, formInputs, getAt, listLimit, moveListItem, newListItem, removeListItem, sectionForms, sectionPaths, setAt, type FormField } from '../shared/content/forms'
import { editorPages } from '../shared/content/pages'
import { internalTargets } from '../shared/content/site'
import { blockIssues } from '../shared/content/validation'

// Le schéma JSON d'un bloc a-t-il un champ à ce chemin ? Un segment numérique
// désigne un élément de liste.
function hasPath(schema: Record<string, unknown>, path: string): boolean {
  let node: Record<string, unknown> | undefined = schema
  for (const segment of path.split('.')) {
    node = /^\d+$/.test(segment)
      ? node?.items as Record<string, unknown> | undefined
      : (node?.properties as Record<string, Record<string, unknown>> | undefined)?.[segment]
  }
  return node !== undefined
}

describe('formulaires de l’éditeur', () => {
  it('EDI-10 : chaque champ a un libellé en français et, s’il est défini, un texte d’aide', () => {
    const fields = Object.values(sectionForms).flatMap(fields => formInputs(fields))

    expect(fields.length).toBeGreaterThan(0)
    for (const field of fields) {
      expect(field.label.trim(), field.path).not.toBe('')
      if (field.help !== undefined) expect(field.help.trim(), field.path).not.toBe('')
    }
  })

  it('EDI-10 : chaque champ correspond à un champ du bloc de sa section', () => {
    for (const page of editorPages) {
      for (const section of page.sections) {
        const schema = z.toJSONSchema(blockSchemas[section.block], { io: 'input' }) as Record<string, unknown>
        for (const field of formInputs(sectionForms[section.id] ?? [])) {
          expect(hasPath(schema, field.path), `${section.id} › ${field.path}`).toBe(true)
        }
      }
    }
  })

  it('formInputs aplatit les lignes, les groupes et les listes (premier élément)', () => {
    const fields: FormField[] = [
      { type: 'row', fields: [{ type: 'text', path: 'a', label: 'A' }, { type: 'url', path: 'b', label: 'B' }] },
      { type: 'group', label: 'G', fields: [{ type: 'toggle', path: 'c', label: 'C' }] },
      { type: 'list', path: 'items', label: 'Éléments', item: { name: 'élément', title: 'd' }, fields: [{ type: 'text', path: 'd', label: 'D' }] },
    ]

    expect(formInputs(fields).map(field => field.path)).toEqual(['a', 'b', 'c', 'items.0.d'])
    expect(sectionPaths(fields)).toEqual(['a', 'b', 'c', 'items'])
  })

  it('les notes et la liste des épreuves ne sont pas des champs', () => {
    const fields: FormField[] = [
      { type: 'note', text: 'L’adresse se modifie ailleurs.' },
      { type: 'raceLinks' },
      { type: 'list', path: 'photos', label: 'Photos', item: { name: 'photo', feminine: true, title: 'alt' }, fields: [{ type: 'image', path: '', label: 'Photo', upload: 'image' }] },
    ]

    expect(formInputs(fields).map(field => field.path)).toEqual(['photos.0'])
    expect(sectionPaths(fields)).toEqual(['photos'])
  })
})

describe('menu du header', () => {
  it('SOC-02 : la destination d’un lien propose chaque cible interne, avec un libellé', () => {
    const menu = sectionForms.header!.find(field => field.type === 'list')!
    const target = formInputs(menu.type === 'list' ? menu.fields : []).find(field => field.path === 'target')!

    expect(target.type === 'text' && target.suggestions?.map(([value]) => value)).toEqual(internalTargets)
    expect(target.type === 'text' && target.suggestions?.find(([value]) => value === '/infos-pratiques#faq')?.[1]).toBe('Infos pratiques › Questions fréquentes')
    expect(target.type === 'text' && target.suggestions?.find(([value]) => value === '/epreuves/trail-40')?.[1]).toBe('Épreuve › Trail 40 km')
  })
})

describe('contraintes des champs', () => {
  it('CNT-03 : longueur maximale et caractère obligatoire lus dans le schéma', () => {
    expect(fieldConstraints('home.presentation', 'title')).toEqual({ required: true, maxLength: 80 })
    expect(fieldConstraints('home.contact', 'text')).toEqual({ required: false, maxLength: 240 })
    expect(fieldConstraints('home.hero', 'cta.label')).toEqual({ required: true, maxLength: 30 })
    expect(fieldConstraints('home.hero', 'showCountdown')).toEqual({ required: false })
  })

  it('CNT-03 : les contraintes d’un champ dans un élément de liste', () => {
    expect(fieldConstraints('infos.faq', 'items.2.question')).toEqual({ required: true, maxLength: 120 })
    expect(fieldConstraints('home.partenaires', 'items.0.url')).toEqual({ required: false, maxLength: 500 })
  })

  it('un chemin inconnu n’a pas de contrainte', () => {
    expect(fieldConstraints('home.hero', 'inconnu.champ')).toEqual({ required: false })
  })
})

describe('listes', () => {
  it('EDI-13 : nombre maximal d’éléments lu dans le schéma', () => {
    expect(listLimit('infos.faq', 'items')).toBe(30)
    expect(listLimit('home.partenaires', 'items')).toBe(40)
    expect(listLimit('header', 'menu')).toBe(8)
  })

  it('EDI-13 : monter ou descendre un élément', () => {
    const list = ['a', 'b', 'c']

    moveListItem(list, 0, 1)
    expect(list).toEqual(['b', 'a', 'c'])
    moveListItem(list, 2, -1)
    expect(list).toEqual(['b', 'c', 'a'])
  })

  it('EDI-13 : un élément ne sort pas de la liste', () => {
    const list = ['a', 'b']

    moveListItem(list, 0, -1)
    moveListItem(list, 1, 1)
    expect(list).toEqual(['a', 'b'])
  })

  it('EDI-13 : ajouter un élément à la fin, en supprimer un', () => {
    const list = [{ name: 'a' }]

    expect(appendListItem(list, { name: 'b' })).toBe(list[1])
    removeListItem(list, 0)
    expect(list).toEqual([{ name: 'b' }])
  })

  it('EDI-13 : un nouvel élément prend les valeurs par défaut du schéma', () => {
    expect(newListItem('infos.faq', 'items')).toEqual({ question: 'Question', answer: '' })
    expect(newListItem('home.partenaires', 'items')).toEqual({ name: 'Partenaire', logo: '', url: '' })
    expect(newListItem('header', 'menu')).toEqual({ label: 'Lien', target: '/#presentation' })
  })
})

describe('chemins des champs', () => {
  it('getAt et setAt suivent un chemin à points', () => {
    const block = { title: 'Titre', cta: { label: 'S’inscrire' } }

    expect(getAt(block, 'cta.label')).toBe('S’inscrire')
    expect(getAt(block, 'cta.absent')).toBeUndefined()
    expect(getAt({ items: [{ name: 'A' }, { name: 'B' }] }, 'items.1.name')).toBe('B')
    setAt(block, 'cta.label', 'Je m’inscris')
    expect(block.cta.label).toBe('Je m’inscris')
  })

  it('un chemin vide désigne l’objet lui-même (élément de liste qui est une image)', () => {
    const photo = { src: '', alt: 'Départ', width: 0, height: 0 }

    expect(getAt(photo, '')).toBe(photo)
    setAt(photo, '', { src: '/uploads/images/a-960.webp', alt: 'Départ', width: 1600, height: 1067 })
    expect(photo).toEqual({ src: '/uploads/images/a-960.webp', alt: 'Départ', width: 1600, height: 1067 })
  })
})

describe('validation d’un bloc', () => {
  it('EDI-11 : les erreurs d’un bloc, par champ, en français', () => {
    expect(blockIssues('home.contact', { visible: true, title: '', text: 'x'.repeat(241) })).toEqual([
      { path: 'title', message: 'Ce champ est obligatoire' },
      { path: 'text', message: expect.stringMatching(/240 caractères/) },
    ])
  })

  it('un bloc valide n’a pas d’erreur', () => {
    expect(blockIssues('home.contact', { visible: true, title: 'Contact', text: '' })).toEqual([])
  })
})
