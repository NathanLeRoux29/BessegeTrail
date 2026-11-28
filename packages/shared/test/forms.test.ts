import { z } from 'zod'
import { describe, expect, it } from 'vitest'
import { blockSchemas } from '../shared/content/blocks'
import { fieldConstraints, formInputs, getAt, sectionForms, setAt, type FormField } from '../shared/content/forms'
import { editorPages } from '../shared/content/pages'
import { blockIssues } from '../shared/content/validation'

// Le schéma JSON d'un bloc a-t-il un champ à ce chemin ?
function hasPath(schema: Record<string, unknown>, path: string): boolean {
  let node: Record<string, unknown> | undefined = schema
  for (const segment of path.split('.')) {
    node = (node?.properties as Record<string, Record<string, unknown>> | undefined)?.[segment]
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

  it('formInputs aplatit les lignes et les groupes', () => {
    const fields: FormField[] = [
      { type: 'row', fields: [{ type: 'text', path: 'a', label: 'A' }, { type: 'url', path: 'b', label: 'B' }] },
      { type: 'group', label: 'G', fields: [{ type: 'toggle', path: 'c', label: 'C' }] },
    ]

    expect(formInputs(fields).map(field => field.path)).toEqual(['a', 'b', 'c'])
  })
})

describe('contraintes des champs', () => {
  it('CNT-03 : longueur maximale et caractère obligatoire lus dans le schéma', () => {
    expect(fieldConstraints('home.presentation', 'title')).toEqual({ required: true, maxLength: 80 })
    expect(fieldConstraints('home.contact', 'text')).toEqual({ required: false, maxLength: 240 })
    expect(fieldConstraints('home.hero', 'cta.label')).toEqual({ required: true, maxLength: 30 })
    expect(fieldConstraints('home.hero', 'showCountdown')).toEqual({ required: false })
  })

  it('un chemin inconnu n’a pas de contrainte', () => {
    expect(fieldConstraints('home.hero', 'inconnu.champ')).toEqual({ required: false })
  })
})

describe('chemins des champs', () => {
  it('getAt et setAt suivent un chemin à points', () => {
    const block = { title: 'Titre', cta: { label: 'S’inscrire' } }

    expect(getAt(block, 'cta.label')).toBe('S’inscrire')
    expect(getAt(block, 'cta.absent')).toBeUndefined()
    setAt(block, 'cta.label', 'Je m’inscris')
    expect(block.cta.label).toBe('Je m’inscris')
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
