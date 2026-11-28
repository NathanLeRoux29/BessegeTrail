import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { demoContent } from '../../../packages/shared/shared/content/demo'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'
import { loadDemoContent } from '../../../packages/shared/server/utils/demo'
import { BlockConflictError, BlockValidationError, readBlock, saveDraft, UnknownBlockError } from '../server/utils/blocks'
import { createUser } from '../server/utils/users'

const migrationsFolder = fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url))
let dir: string
let path: string

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'bessege-blocks-'))
  path = join(dir, 'bessege.sqlite')
  prepareDatabase(path, readMigrationFiles({ migrationsFolder }))
  loadDemoContent(path, demoContent)
  await createUser(path, { email: 'marie@trail-besseges.fr', name: 'Marie' })
  await createUser(path, { email: 'paul@trail-besseges.fr', name: 'Paul' })
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

const contact = { visible: true, title: 'Écrivez-nous', text: 'Une question ?' }
// 17 avril 2027, 14 h 05, heure de Paris.
const at = new Date('2027-04-17T12:05:00Z')

describe('saveDraft', () => {
  it('CNT-07 : enregistrer crée le brouillon, sans toucher la version publiée', () => {
    const before = readBlock(path, 'home.contact')
    const saved = saveDraft(path, 'home.contact', contact, before.revision, 1, at)
    const after = readBlock(path, 'home.contact')

    expect(saved.revision).toBe(before.revision + 1)
    expect(after.draft).toEqual(contact)
    expect(after.published).toEqual(before.published)
  })

  it('CNT-07 : enregistrer à nouveau remplace le brouillon', () => {
    const first = saveDraft(path, 'home.contact', contact, 0, 1, at)
    saveDraft(path, 'home.contact', { ...contact, title: 'Nous contacter' }, first.revision, 1, at)

    expect(readBlock(path, 'home.contact').draft).toMatchObject({ title: 'Nous contacter' })
  })

  it('CNT-12 : le brouillon enregistre son auteur et sa date', () => {
    saveDraft(path, 'home.contact', contact, 0, 2, at)

    expect(readBlock(path, 'home.contact')).toMatchObject({ draftBy: 'Paul', draftAt: at })
  })

  it('CNT-06 : le brouillon enregistré est la version validée, assainie', () => {
    saveDraft(path, 'home.presentation', { visible: true, title: 'L’événement', text: '<p onclick="alert(1)">Bonjour</p><script>x</script>' }, 0, 1, at)

    expect(readBlock(path, 'home.presentation').draft).toMatchObject({ text: '<p>Bonjour</p>' })
  })

  it('CNT-02 : un contenu non conforme est refusé avec la liste des champs en erreur, en français', () => {
    const attempt = () => saveDraft(path, 'home.contact', { visible: true, title: '', text: 'x'.repeat(241) }, 0, 1, at)

    expect(attempt).toThrow(BlockValidationError)
    try {
      attempt()
    }
    catch (error) {
      expect((error as BlockValidationError).issues).toEqual([
        { path: 'title', message: 'Ce champ est obligatoire' },
        { path: 'text', message: expect.stringMatching(/240/) },
      ])
      expect((error as BlockValidationError).issues[1]!.message).toMatch(/caractères/)
    }
    expect(readBlock(path, 'home.contact').draft).toBeNull()
  })

  it('CNT-13 : un enregistrement fait sur une version dépassée est refusé, avec l’auteur et l’heure', () => {
    saveDraft(path, 'home.contact', contact, 0, 2, at)

    expect(() => saveDraft(path, 'home.contact', contact, 0, 1, at)).toThrow(BlockConflictError)
    expect(() => saveDraft(path, 'home.contact', contact, 0, 1, at)).toThrow('Ce contenu a été modifié par Paul à 14 h 05. Rechargez la page.')
  })

  it('un bloc inconnu est refusé', () => {
    expect(() => saveDraft(path, 'home.inconnu', contact, 0, 1, at)).toThrow(UnknownBlockError)
    expect(() => readBlock(path, 'home.inconnu')).toThrow(UnknownBlockError)
  })

  it('CNT-07 : un bloc absent de la base est créé, avec la version par défaut comme version publiée', () => {
    const db = new DatabaseSync(path)
    db.prepare('DELETE FROM blocks WHERE key = ?').run('home.contact')
    db.close()

    saveDraft(path, 'home.contact', contact, 0, 1, at)

    expect(readBlock(path, 'home.contact')).toMatchObject({ draft: contact, published: { visible: false, title: 'Contact' }, revision: 1 })
  })
})
