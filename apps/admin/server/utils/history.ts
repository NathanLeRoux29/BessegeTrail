import { and, desc, eq, sql } from 'drizzle-orm'
import { blockSchemas, type BlockKey } from '../../../../packages/shared/shared/content/blocks'
import { pageBlockKeys } from '../../../../packages/shared/shared/content/pages'
import { blocks, pageVersions, users } from '../../../../packages/shared/server/database/schema'
import { openWritableDatabase } from '../../../../packages/shared/server/utils/database'

// Historique des versions publiées d'une page (CNT-14, CNT-15).

const kept = 10

export class UnknownVersionError extends Error {
  constructor(id: number) {
    super(`Version inconnue : ${id}`)
  }
}

type Transaction = Parameters<Parameters<ReturnType<typeof openWritableDatabase>['transaction']>[0]>[0]

// CNT-14 : copie des blocs publiés de la page, dans la transaction de la
// publication ; seules les 10 dernières versions sont gardées.
export function recordVersion(tx: Transaction, page: string, keys: BlockKey[], userId: number, now: Date) {
  const published = tx.select({ key: blocks.key, published: blocks.published }).from(blocks).where(sql`${blocks.key} in ${keys}`).all()
  tx.insert(pageVersions).values({ page, blocks: Object.fromEntries(published.map(({ key, published }) => [key, published])), publishedAt: now, publishedBy: userId }).run()
  tx.run(sql`delete from ${pageVersions} where ${pageVersions.page} = ${page} and ${pageVersions.id} not in (
    select ${pageVersions.id} from ${pageVersions} where ${pageVersions.page} = ${page} order by ${pageVersions.publishedAt} desc, ${pageVersions.id} desc limit ${kept})`)
}

// Titre qui distingue les versions : celui du premier bloc qui en a un.
function versionTitle(content: Record<string, unknown>): string {
  for (const block of Object.values(content) as Record<string, unknown>[]) {
    if (typeof block?.title === 'string') return block.title
    if (typeof block?.name === 'string') return block.name
  }
  return ''
}

export function listVersions(path: string, page: string) {
  return openWritableDatabase(path)
    .select({ id: pageVersions.id, publishedAt: pageVersions.publishedAt, publishedBy: users.name, blocks: pageVersions.blocks })
    .from(pageVersions)
    .leftJoin(users, eq(pageVersions.publishedBy, users.id))
    .where(eq(pageVersions.page, page))
    .orderBy(desc(pageVersions.publishedAt), desc(pageVersions.id))
    .all()
    .map(({ blocks: content, ...version }) => ({ ...version, title: versionTitle(content) }))
}

// CNT-15 : la version devient le brouillon de la page, revalidée par le schéma
// actuel de chaque bloc (champs ajoutés depuis : valeur par défaut, CNT-30).
export function restoreVersion(path: string, page: string, id: number, userId: number, now = new Date()) {
  const db = openWritableDatabase(path)
  const version = db.select().from(pageVersions).where(and(eq(pageVersions.id, id), eq(pageVersions.page, page))).get()
  if (!version) throw new UnknownVersionError(id)
  const keys = pageBlockKeys(page) ?? []
  db.transaction((tx) => {
    for (const key of keys) {
      if (!(key in version.blocks)) continue
      const draft = blockSchemas[key].parse(version.blocks[key])
      tx.update(blocks).set({ draft, draftAt: now, draftBy: userId, revision: sql`${blocks.revision} + 1` }).where(eq(blocks.key, key)).run()
    }
  })
}
