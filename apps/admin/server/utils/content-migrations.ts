import { eq } from 'drizzle-orm'
import { blockKeys, type BlockKey } from '../../../../packages/shared/shared/content/blocks'
import { blockIssues, type FieldIssue } from '../../../../packages/shared/shared/content/validation'
import { blocks, contentMigrations as appliedMigrations, pageVersions } from '../../../../packages/shared/server/database/schema'
import { openWritableDatabase } from '../../../../packages/shared/server/utils/database'

// Migrations de contenu (CNT-31 à CNT-33) : un renommage, un déplacement ou une
// suppression de champ transforme le contenu existant, version publiée,
// brouillon et historique compris. Exécutées par l'admin au démarrage, après les
// migrations Drizzle, une seule fois chacune.

export interface ContentMigration {
  // Identifiant stable, daté : « 2027-01-15-footer-organizer ». Son test est
  // test/content-migrations/<id>.test.ts (CNT-32).
  id: string
  description: string
  // Contenu d'un bloc dans l'ancien format → nouveau format. Un bloc non concerné
  // est renvoyé tel quel.
  migrate: (key: BlockKey, content: Record<string, unknown>) => Record<string, unknown>
}

// Migrations de contenu, dans l'ordre d'application. Ajouter à la fin, ne jamais
// modifier une migration déjà livrée.
export const contentMigrations: ContentMigration[] = []

type Content = Record<string, unknown>

// Applique les migrations pas encore appliquées ; renvoie leurs identifiants.
export function runContentMigrations(path: string, migrations: ContentMigration[], now = new Date()): string[] {
  const db = openWritableDatabase(path)
  const done = new Set(db.select({ id: appliedMigrations.id }).from(appliedMigrations).all().map(({ id }) => id))
  const applied: string[] = []
  for (const migration of migrations) {
    if (done.has(migration.id)) continue
    db.transaction((tx) => {
      for (const row of tx.select().from(blocks).all()) {
        const key = row.key as BlockKey
        tx.update(blocks).set({
          published: migration.migrate(key, row.published as Content),
          draft: row.draft === null ? null : migration.migrate(key, row.draft as Content),
        }).where(eq(blocks.key, row.key)).run()
      }
      for (const version of tx.select().from(pageVersions).all()) {
        const migrated = Object.fromEntries(Object.entries(version.blocks).map(([key, content]) => [key, migration.migrate(key as BlockKey, content as Content)]))
        tx.update(pageVersions).set({ blocks: migrated }).where(eq(pageVersions.id, version.id)).run()
      }
      tx.insert(appliedMigrations).values({ id: migration.id, appliedAt: now }).run()
    })
    applied.push(migration.id)
  }
  return applied
}

export interface StoredContentIssue {
  key: string
  version: 'publiée' | 'brouillon'
  issues: FieldIssue[]
}

// CNT-33 : validation de tout le contenu en base, versions publiées et brouillons.
export function storedContentIssues(path: string): StoredContentIssue[] {
  const rows = openWritableDatabase(path).select().from(blocks).all()
  return rows.flatMap((row) => {
    if (!(blockKeys as string[]).includes(row.key)) return []
    const key = row.key as BlockKey
    const found: StoredContentIssue[] = []
    const published = blockIssues(key, row.published)
    if (published.length) found.push({ key, version: 'publiée', issues: published })
    if (row.draft !== null) {
      const draft = blockIssues(key, row.draft)
      if (draft.length) found.push({ key, version: 'brouillon', issues: draft })
    }
    return found
  })
}

export class InvalidContentError extends Error {}

// Un contenu invalide empêche le démarrage de l'admin (le déploiement échoue,
// DEP-15) : chaque bloc en erreur est journalisé.
export function assertValidContent(path: string): void {
  const found = storedContentIssues(path)
  if (!found.length) return
  const details = found.flatMap(({ key, version, issues }) => issues.map(issue => `${key} (version ${version}) : ${issue.path} : ${issue.message}`))
  throw new InvalidContentError(`Contenu invalide, l’admin ne démarre pas :\n${details.join('\n')}`)
}

// Migrations de contenu, puis validation.
export function prepareContent(path: string, migrations: ContentMigration[]): string[] {
  const applied = runContentMigrations(path, migrations)
  assertValidContent(path)
  return applied
}
