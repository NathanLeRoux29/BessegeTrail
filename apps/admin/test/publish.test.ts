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
import { readBlock, saveDraft } from '../server/utils/blocks'
import { cancelPage, pagesWithDrafts, publishPage, UnknownPageError } from '../server/utils/publish'
import { createUser } from '../server/utils/users'

const migrationsFolder = fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url))
let dir: string
let path: string
const at = new Date('2027-04-17T12:05:00Z')

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'bessege-publish-'))
  path = join(dir, 'bessege.sqlite')
  prepareDatabase(path, readMigrationFiles({ migrationsFolder }))
  loadDemoContent(path, demoContent)
  await createUser(path, { email: 'marie@trail-besseges.fr', name: 'Marie' })
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

// Trois brouillons sur l'accueil.
function draftHome() {
  for (const [key, title] of [['home.presentation', 'Le trail'], ['home.galerie', 'Photos'], ['home.contact', 'Écrivez-nous']] as const) {
    saveDraft(path, key, { ...readBlock(path, key).published as object, title }, readBlock(path, key).revision, 1, at)
  }
}

describe('publishPage', () => {
  it('CNT-09 / CNT-12 : tous les brouillons de la page deviennent la version publiée, avec l’auteur et la date', () => {
    draftHome()
    const published = publishPage(path, 'accueil', 1, at)

    expect(published).toEqual(['home.presentation', 'home.galerie', 'home.contact'])
    for (const key of published) {
      expect(readBlock(path, key)).toMatchObject({ draft: null, publishedBy: 'Marie', publishedAt: at })
    }
    expect(readBlock(path, 'home.galerie').published).toMatchObject({ title: 'Photos' })
  })

  it('CNT-09 : un échec en cours de publication n’en publie aucun (une seule transaction)', () => {
    draftHome()
    // Brouillon devenu invalide (schéma changé depuis son enregistrement).
    const db = new DatabaseSync(path)
    db.prepare('UPDATE blocks SET draft = ? WHERE key = ?').run(JSON.stringify({ title: '' }), 'home.contact')
    db.close()

    expect(() => publishPage(path, 'accueil', 1, at)).toThrow(/home\.contact/)
    expect(readBlock(path, 'home.presentation').draft).toMatchObject({ title: 'Le trail' })
    expect(readBlock(path, 'home.presentation').published).toMatchObject({ title: 'L’événement' })
  })

  it('CNT-09 : une page sans brouillon ne change rien', () => {
    expect(publishPage(path, 'infos-pratiques', 1, at)).toEqual([])
  })

  it('CNT-09 : les brouillons des autres pages ne sont pas publiés', () => {
    draftHome()
    saveDraft(path, 'infos.page', { ...readBlock(path, 'infos.page').published as object, title: 'Infos' }, readBlock(path, 'infos.page').revision, 1, at)
    publishPage(path, 'accueil', 1, at)

    expect(readBlock(path, 'infos.page').draft).toMatchObject({ title: 'Infos' })
  })

  it('CNT-13 : publier change la révision, un éditeur qui avait la page ouverte est averti', () => {
    draftHome()
    const before = readBlock(path, 'home.contact').revision
    publishPage(path, 'accueil', 1, at)

    expect(readBlock(path, 'home.contact').revision).toBe(before + 1)
  })
})

describe('cancelPage', () => {
  it('CNT-10 : annuler supprime les brouillons de la page, la version publiée reste', () => {
    draftHome()
    const cancelled = cancelPage(path, 'accueil')

    expect(cancelled).toEqual(['home.presentation', 'home.galerie', 'home.contact'])
    expect(readBlock(path, 'home.presentation')).toMatchObject({ draft: null, published: { title: 'L’événement' } })
  })

  it('une page inconnue est refusée', () => {
    expect(() => publishPage(path, 'inconnue', 1, at)).toThrow(UnknownPageError)
    expect(() => cancelPage(path, 'inconnue')).toThrow(UnknownPageError)
  })
})

describe('pagesWithDrafts', () => {
  it('EDI-24 : les pages qui ont des modifications non publiées sont signalées', () => {
    expect(pagesWithDrafts(path)).toEqual([])
    draftHome()
    saveDraft(path, 'race.trail-40', { ...readBlock(path, 'race.trail-40').published as object, name: 'La Cévenole' }, readBlock(path, 'race.trail-40').revision, 1, at)

    expect(pagesWithDrafts(path)).toEqual(['accueil', 'epreuve-trail-40'])
  })
})
