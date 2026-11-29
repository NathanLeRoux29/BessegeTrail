import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { demoContent } from '../../../packages/shared/shared/content/demo'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'
import { loadDemoContent } from '../../../packages/shared/server/utils/demo'
import { readBlock, saveDraft } from '../server/utils/blocks'
import { listVersions, restoreVersion, UnknownVersionError } from '../server/utils/history'
import { publishPage } from '../server/utils/publish'
import { createUser } from '../server/utils/users'

const migrationsFolder = fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url))
let dir: string
let path: string

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'bessege-history-'))
  path = join(dir, 'bessege.sqlite')
  prepareDatabase(path, readMigrationFiles({ migrationsFolder }))
  loadDemoContent(path, demoContent)
  await createUser(path, { email: 'lea@trail-besseges.fr', name: 'Léa' })
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

// Publie la page Confidentialité avec un nouveau titre.
function publishTitle(title: string, at: Date) {
  const block = readBlock(path, 'page.confidentialite')
  saveDraft(path, 'page.confidentialite', { ...block.published as object, title }, block.revision, 1, at)
  publishPage(path, 'confidentialite', 1, at)
}

describe('historique des versions publiées', () => {
  it('CNT-14 : chaque publication garde une version de la page, la plus récente en premier', () => {
    publishTitle('Vos données', new Date('2026-11-20T10:00:00Z'))
    publishTitle('Vos données personnelles', new Date('2026-11-21T10:00:00Z'))

    expect(listVersions(path, 'confidentialite')).toEqual([
      { id: expect.any(Number), publishedAt: new Date('2026-11-21T10:00:00Z'), publishedBy: 'Léa', title: 'Vos données personnelles' },
      { id: expect.any(Number), publishedAt: new Date('2026-11-20T10:00:00Z'), publishedBy: 'Léa', title: 'Vos données' },
    ])
    expect(listVersions(path, 'mentions-legales')).toEqual([])
  })

  it('CNT-14 : après 12 publications, il reste les 10 dernières versions', () => {
    for (let index = 1; index <= 12; index++) publishTitle(`Version ${index}`, new Date(Date.UTC(2026, 10, index)))

    const versions = listVersions(path, 'confidentialite')
    expect(versions).toHaveLength(10)
    expect(versions[0]!.title).toBe('Version 12')
    expect(versions.at(-1)!.title).toBe('Version 3')
  })

  it('CNT-14 : une publication sans brouillon ne crée pas de version', () => {
    publishPage(path, 'confidentialite', 1, new Date())

    expect(listVersions(path, 'confidentialite')).toEqual([])
  })
})

describe('restauration d’une version', () => {
  it('CNT-15 : la version restaurée devient le brouillon de la page, à vérifier puis publier', () => {
    publishTitle('Vos données', new Date('2026-11-20T10:00:00Z'))
    publishTitle('Vos données personnelles', new Date('2026-11-21T10:00:00Z'))
    const older = listVersions(path, 'confidentialite')[1]!

    restoreVersion(path, 'confidentialite', older.id, 1, new Date('2026-11-22T10:00:00Z'))

    const block = readBlock(path, 'page.confidentialite')
    expect(block.draft).toMatchObject({ title: 'Vos données' })
    expect(block.published).toMatchObject({ title: 'Vos données personnelles' })
    expect(block.draftBy).toBe('Léa')
  })

  it('CNT-15 : une version inconnue, ou d’une autre page, est refusée', () => {
    publishTitle('Vos données', new Date('2026-11-20T10:00:00Z'))
    const version = listVersions(path, 'confidentialite')[0]!

    expect(() => restoreVersion(path, 'confidentialite', 9999, 1)).toThrow(UnknownVersionError)
    expect(() => restoreVersion(path, 'mentions-legales', version.id, 1)).toThrow(UnknownVersionError)
  })
})
