import { existsSync, mkdirSync, mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { demoContent } from '../../../packages/shared/shared/content/demo'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'
import { loadDemoContent } from '../../../packages/shared/server/utils/demo'
import { readBlock, saveDraft } from '../server/utils/blocks'
import { cleanUploads } from '../server/utils/cleanup'
import { publishPage } from '../server/utils/publish'
import { createUser } from '../server/utils/users'

const migrationsFolder = fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url))
let dir: string
let path: string
let uploads: string
const now = new Date('2026-11-28T15:00:00Z')
const old = new Date('2026-11-20T10:00:00Z')

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'bessege-cleanup-'))
  path = join(dir, 'bessege.sqlite')
  uploads = join(dir, 'uploads')
  prepareDatabase(path, readMigrationFiles({ migrationsFolder }))
  loadDemoContent(path, demoContent)
  await createUser(path, { email: 'lea@trail-besseges.fr', name: 'Léa' })
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

// Fichier envoyé, daté (les fichiers récents ne sont jamais supprimés).
function upload(file: string, at = old) {
  mkdirSync(join(uploads, file, '..'), { recursive: true })
  writeFileSync(join(uploads, file), 'contenu')
  utimesSync(join(uploads, file), at, at)
}

function draftImage(key: 'home.presentation' | 'home.benevoles', src: string) {
  const block = readBlock(path, key)
  saveDraft(path, key, { ...block.published as object, image: { src, alt: 'Photo', width: 1600, height: 1067 } }, block.revision, 1, now)
}

const exists = (file: string) => existsSync(join(uploads, file))

describe('nettoyage des fichiers envoyés', () => {
  it('CNT-25 : un fichier qui n’est plus référencé par aucun bloc est supprimé', () => {
    upload('images/orphelin-480.webp')
    upload('images/orphelin-960.webp')
    upload('fichiers/ancien.pdf')

    expect(cleanUploads(path, uploads, now).sort()).toEqual(['fichiers/ancien.pdf', 'images/orphelin-480.webp', 'images/orphelin-960.webp'])
    expect(exists('images/orphelin-960.webp')).toBe(false)
  })

  it('CNT-25 : un fichier référencé par un brouillon est gardé, avec toutes les tailles de l’image', () => {
    for (const width of [480, 960, 1600]) upload(`images/brouillon-${width}.webp`)
    draftImage('home.presentation', '/uploads/images/brouillon-960.webp')

    expect(cleanUploads(path, uploads, now)).toEqual([])
    expect(exists('images/brouillon-480.webp')).toBe(true)
  })

  it('CNT-25 : un fichier référencé seulement dans l’historique des versions est gardé', () => {
    upload('images/historique-960.webp')
    upload('images/actuelle-960.webp')
    draftImage('home.presentation', '/uploads/images/historique-960.webp')
    publishPage(path, 'accueil', 1, now)
    draftImage('home.presentation', '/uploads/images/actuelle-960.webp')
    publishPage(path, 'accueil', 1, now)

    expect(cleanUploads(path, uploads, now)).toEqual([])
    expect(exists('images/historique-960.webp')).toBe(true)
  })

  it('CNT-25 : un fichier envoyé depuis moins de 24 heures est gardé (pas encore enregistré)', () => {
    upload('logos/tout-juste-envoye.webp', new Date(now.getTime() - 3600_000))

    expect(cleanUploads(path, uploads, now)).toEqual([])
  })

  it('CNT-25 : sans dossier d’envoi, rien à nettoyer', () => {
    expect(cleanUploads(path, join(dir, 'absent'), now)).toEqual([])
  })
})
