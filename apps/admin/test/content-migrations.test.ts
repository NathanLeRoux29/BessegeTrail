import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { eq } from 'drizzle-orm'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { demoContent } from '../../../packages/shared/shared/content/demo'
import { blocks, pageVersions } from '../../../packages/shared/server/database/schema'
import { openWritableDatabase, prepareDatabase } from '../../../packages/shared/server/utils/database'
import { loadDemoContent } from '../../../packages/shared/server/utils/demo'
import { readBlock, saveDraft } from '../server/utils/blocks'
import { contentMigrations, InvalidContentError, prepareContent, runContentMigrations, storedContentIssues, type ContentMigration } from '../server/utils/content-migrations'
import { publishPage } from '../server/utils/publish'
import { createUser } from '../server/utils/users'

const migrationsFolder = fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url))
let dir: string
let path: string

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'bessege-content-migrations-'))
  path = join(dir, 'bessege.sqlite')
  prepareDatabase(path, readMigrationFiles({ migrationsFolder }))
  loadDemoContent(path, demoContent)
  await createUser(path, { email: 'lea@trail-besseges.fr', name: 'Léa' })
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

// Migration d'exemple : le champ « association » du footer devient « organizer ».
const renameOrganizer: ContentMigration = {
  id: '2027-01-15-footer-organizer',
  description: 'Le nom de l’association du footer devient « organizer »',
  migrate(key, content) {
    if (key !== 'footer' || !('association' in content)) return content
    const { association, ...rest } = content
    return { ...rest, organizer: association }
  },
}

const raw = (key: string) => openWritableDatabase(path).select().from(blocks).where(eq(blocks.key, key)).get()!

describe('migrations de contenu', () => {
  it('CNT-31 : une migration s’applique à la version publiée, au brouillon et à l’historique, une seule fois', () => {
    const footer = readBlock(path, 'footer')
    saveDraft(path, 'footer', { ...footer.published as object, association: 'Brouillon' }, footer.revision, 1)
    publishPage(path, 'elements-communs', 1)
    const draft = readBlock(path, 'footer')
    saveDraft(path, 'footer', { ...draft.published as object, association: 'Nouveau brouillon' }, draft.revision, 1)

    expect(runContentMigrations(path, [renameOrganizer])).toEqual(['2027-01-15-footer-organizer'])

    expect(raw('footer').published).toMatchObject({ organizer: 'Brouillon' })
    expect(raw('footer').published).not.toHaveProperty('association')
    expect(raw('footer').draft).toMatchObject({ organizer: 'Nouveau brouillon' })
    const version = openWritableDatabase(path).select().from(pageVersions).get()!
    expect(version.blocks.footer).toMatchObject({ organizer: 'Brouillon' })
    expect(raw('header').published).toEqual(readBlock(path, 'header').published)

    expect(runContentMigrations(path, [renameOrganizer])).toEqual([])
  })

  it('CNT-33 : un contenu valide passe la validation', () => {
    expect(storedContentIssues(path)).toEqual([])
  })

  it('CNT-33 : un contenu invalide est signalé, bloc par bloc, publié ou brouillon', () => {
    openWritableDatabase(path).update(blocks).set({ published: { title: '' }, draft: { title: 'x'.repeat(200) } }).where(eq(blocks.key, 'home.contact')).run()

    expect(storedContentIssues(path)).toEqual([
      { key: 'home.contact', version: 'publiée', issues: [{ path: 'title', message: 'Ce champ est obligatoire' }] },
      { key: 'home.contact', version: 'brouillon', issues: [{ path: 'title', message: expect.stringMatching(/80/) }] },
    ])
  })

  it('CNT-33 : au démarrage, un contenu invalide après migrations empêche l’admin de démarrer', () => {
    openWritableDatabase(path).update(blocks).set({ published: { title: '' } }).where(eq(blocks.key, 'home.contact')).run()

    expect(() => prepareContent(path, [])).toThrow(InvalidContentError)
    expect(() => prepareContent(path, [])).toThrow(/home\.contact \(version publiée\) : title : Ce champ est obligatoire/)
  })

  it('CNT-31 : au démarrage, les migrations passent avant la validation', () => {
    openWritableDatabase(path).update(blocks).set({ published: { title: '' } }).where(eq(blocks.key, 'home.contact')).run()
    const fixContact: ContentMigration = { id: 'reparer-contact', description: 'Titre par défaut', migrate: (key, content) => key === 'home.contact' ? { ...content, title: 'Contact' } : content }

    expect(prepareContent(path, [fixContact])).toEqual(['reparer-contact'])
  })

  it('CNT-32 : chaque migration de contenu a son test, du format ancien au nouveau', () => {
    for (const migration of contentMigrations) {
      expect(existsSync(new URL(`./content-migrations/${migration.id}.test.ts`, import.meta.url)), migration.id).toBe(true)
    }
  })
})
