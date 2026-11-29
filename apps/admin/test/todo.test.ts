import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { eq } from 'drizzle-orm'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { demoContent } from '../../../packages/shared/shared/content/demo'
import { blocks } from '../../../packages/shared/server/database/schema'
import { openWritableDatabase, prepareDatabase } from '../../../packages/shared/server/utils/database'
import { loadDemoContent } from '../../../packages/shared/server/utils/demo'
import { readBlock, saveDraft } from '../server/utils/blocks'
import { pageTiles, todoList } from '../server/utils/todo'
import { createUser } from '../server/utils/users'

const migrationsFolder = fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url))
let dir: string
let path: string
const now = new Date('2026-11-28T15:00:00+01:00')

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'bessege-todo-'))
  path = join(dir, 'bessege.sqlite')
  prepareDatabase(path, readMigrationFiles({ migrationsFolder }))
  loadDemoContent(path, demoContent)
  await createUser(path, { email: 'lea@trail-besseges.fr', name: 'Léa' })
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

function draft(key: string, changes: object, at = new Date('2026-11-27T18:42:00+01:00')) {
  const block = readBlock(path, key)
  saveDraft(path, key, { ...block.published as object, ...changes }, block.revision, 1, at)
}

// Contenu publié modifié sans validation (contenu ancien, ou importé).
function publishRaw(key: string, changes: object) {
  openWritableDatabase(path).update(blocks).set({ published: { ...readBlock(path, key).published as object, ...changes } }).where(eq(blocks.key, key)).run()
}

const completeRace = () => publishRaw('race.trail-13', { registerUrl: 'https://www.example.org/inscription' })

describe('liste « À faire »', () => {
  it('DSH-11 : une ligne par page ayant des modifications non publiées, avec l’auteur et la date', () => {
    completeRace()
    draft('home.contact', { title: 'Écrivez-nous' })
    draft('race.trail-40', { price: '30 €' }, new Date('2026-11-28T09:15:00+01:00'))

    expect(todoList(path, now)).toEqual([
      { page: 'accueil', label: 'Accueil : modifications non publiées', detail: 'Brouillon enregistré par Léa hier à 18 h 42' },
      { page: 'epreuve-trail-40', label: 'Trail 40 km : modifications non publiées', detail: 'Brouillon enregistré par Léa aujourd’hui à 9 h 15' },
    ])
  })

  it('DSH-12 : une épreuve visible sans lien d’inscription est signalée', () => {
    expect(todoList(path, now)).toEqual([
      { page: 'epreuve-trail-13', label: 'Trail 13 km : lien d’inscription manquant', detail: 'Le bouton « S’inscrire » ne s’affiche pas sur la page de l’épreuve.' },
    ])
  })

  it('DSH-12 : une épreuve masquée sans lien d’inscription ne l’est pas', () => {
    publishRaw('race.trail-13', { visible: false })

    expect(todoList(path, now)).toEqual([])
  })

  it('DSH-12 : une image sans texte alternatif et une date de départ absente sont signalées', () => {
    completeRace()
    publishRaw('home.presentation', { image: { ...demoContent['home.presentation'].image, alt: '' } })
    draft('settings', { startDate: '' })

    expect(todoList(path, now)).toEqual([
      { page: 'elements-communs', label: 'Header, footer et paramètres : modifications non publiées', detail: 'Brouillon enregistré par Léa hier à 18 h 42' },
      { page: 'accueil', label: 'Accueil : image sans texte alternatif', detail: 'Présentation : décrivez l’image pour les personnes malvoyantes.' },
      { page: 'elements-communs', label: 'Header, footer et paramètres : date de départ non renseignée', detail: 'Le compte à rebours ne s’affiche pas.' },
    ])
  })

  it('DSH-13 : tout est publié et complet, la liste est vide', () => {
    completeRace()

    expect(todoList(path, now)).toEqual([])
  })
})

describe('tuiles des pages', () => {
  it('DSH-14 : une tuile par page éditable, avec son état', () => {
    publishRaw('race.randonnee', { visible: false })
    draft('page.mentions-legales', { title: 'Informations légales' })

    const tiles = pageTiles(path)

    expect(tiles.map(tile => tile.id)).toEqual(['accueil', 'infos-pratiques', 'epreuve-trail-40', 'epreuve-trail-20', 'epreuve-trail-13', 'epreuve-randonnee', 'epreuve-marche-solidaire', 'mentions-legales', 'confidentialite', 'elements-communs'])
    expect(tiles.find(tile => tile.id === 'accueil')).toEqual({ id: 'accueil', label: 'Accueil', kind: 'Page', state: 'Publié' })
    expect(tiles.find(tile => tile.id === 'epreuve-randonnee')?.state).toBe('Masquée')
    expect(tiles.find(tile => tile.id === 'mentions-legales')?.state).toBe('Brouillon')
  })
})
