import { eq, sql } from 'drizzle-orm'
import { alias } from 'drizzle-orm/sqlite-core'
import { z } from 'zod'
import { blockKeys, blockSchemas, type BlockKey } from '../../../../packages/shared/shared/content/blocks'
import { blocks, users } from '../../../../packages/shared/server/database/schema'
import { openWritableDatabase } from '../../../../packages/shared/server/utils/database'

// Brouillons des blocs de contenu (CNT-02, CNT-07, CNT-12, CNT-13).

// Messages de validation en français (CNT-02), en plus de ceux des schémas.
z.config(z.locales.fr())

export class UnknownBlockError extends Error {
  constructor(key: string) {
    super(`Bloc inconnu : ${key}`)
  }
}

export interface FieldIssue {
  path: string
  message: string
}

export class BlockValidationError extends Error {
  constructor(readonly issues: FieldIssue[]) {
    super('Le contenu contient des erreurs')
  }
}

export class BlockConflictError extends Error {}

function assertKey(key: string): asserts key is BlockKey {
  if (!(blockKeys as string[]).includes(key)) throw new UnknownBlockError(key)
}

const draftAuthor = alias(users, 'draft_author')
const publishAuthor = alias(users, 'publish_author')

export function readBlock(path: string, key: string) {
  assertKey(key)
  const row = openWritableDatabase(path)
    .select({
      published: blocks.published,
      publishedAt: blocks.publishedAt,
      publishedBy: publishAuthor.name,
      draft: blocks.draft,
      draftAt: blocks.draftAt,
      draftBy: draftAuthor.name,
      revision: blocks.revision,
    })
    .from(blocks)
    .leftJoin(draftAuthor, eq(blocks.draftBy, draftAuthor.id))
    .leftJoin(publishAuthor, eq(blocks.publishedBy, publishAuthor.id))
    .where(eq(blocks.key, key))
    .get()
  // Bloc absent (ajouté au schéma depuis) : version par défaut, jamais enregistrée.
  return row ?? { published: blockSchemas[key].parse({}), publishedAt: null, publishedBy: null, draft: null, draftAt: null, draftBy: null, revision: 0 }
}

// « 14 h 05 », heure de Paris.
const time = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: 'numeric', minute: '2-digit', hourCycle: 'h23' })

function formatTime(date: Date): string {
  const parts = Object.fromEntries(time.formatToParts(date).map(part => [part.type, part.value]))
  return `${Number(parts.hour)} h ${parts.minute}`
}

// Enregistre le brouillon d'un bloc, validé et assaini par son schéma. La révision
// attendue est celle lue à l'ouverture : si le bloc a changé depuis (autre
// éditeur), l'enregistrement est refusé. Renvoie la nouvelle révision.
export function saveDraft(path: string, key: string, content: unknown, expectedRevision: number, userId: number, now = new Date()) {
  assertKey(key)
  const result = blockSchemas[key].safeParse(content)
  if (!result.success) {
    throw new BlockValidationError(result.error.issues.map(issue => ({ path: issue.path.join('.'), message: issue.message })))
  }

  const current = readBlock(path, key)
  if (current.revision !== expectedRevision) {
    const author = (current.draft ? current.draftBy : current.publishedBy) ?? 'un autre éditeur'
    const date = current.draft ? current.draftAt : current.publishedAt
    throw new BlockConflictError(`Ce contenu a été modifié par ${author}${date ? ` à ${formatTime(date)}` : ''}. Rechargez la page.`)
  }

  const db = openWritableDatabase(path)
  const row = db.insert(blocks)
    .values({ key, published: current.published, draft: result.data, draftAt: now, draftBy: userId, revision: 1 })
    .onConflictDoUpdate({
      target: blocks.key,
      set: { draft: result.data, draftAt: now, draftBy: userId, revision: sql`${blocks.revision} + 1` },
      // Verrouillage optimiste, aussi dans la requête : deux enregistrements
      // simultanés ne peuvent pas passer tous les deux.
      setWhere: eq(blocks.revision, expectedRevision),
    })
    .returning({ revision: blocks.revision })
    .get()
  if (!row) throw new BlockConflictError('Ce contenu vient d’être modifié par un autre éditeur. Rechargez la page.')
  return { revision: row.revision, draftAt: now }
}
