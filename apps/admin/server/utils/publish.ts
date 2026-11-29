import { and, eq, inArray, isNotNull, sql } from 'drizzle-orm'
import { blockSchemas } from '../../../../packages/shared/shared/content/blocks'
import { editorPages, pageBlockKeys } from '../../../../packages/shared/shared/content/pages'
import { blocks } from '../../../../packages/shared/server/database/schema'
import { openWritableDatabase } from '../../../../packages/shared/server/utils/database'
import { recordVersion } from './history'

// Publication et annulation d'une page entière (CNT-09, CNT-10).

export class UnknownPageError extends Error {
  constructor(page: string) {
    super(`Page inconnue : ${page}`)
  }
}

function keysOf(page: string) {
  const keys = pageBlockKeys(page)
  if (!keys) throw new UnknownPageError(page)
  return keys
}

// Tous les brouillons de la page deviennent la version publiée, dans une seule
// transaction : au moindre échec, rien n'est publié. Chaque brouillon est validé à
// nouveau (son schéma a pu changer depuis). La révision change, pour avertir un
// éditeur qui avait la page ouverte (CNT-13). Renvoie les clés publiées.
export function publishPage(path: string, page: string, userId: number, now = new Date()): string[] {
  const keys = keysOf(page)
  const db = openWritableDatabase(path)
  return db.transaction((tx) => {
    const drafts = tx.select({ key: blocks.key, draft: blocks.draft }).from(blocks)
      .where(and(inArray(blocks.key, keys), isNotNull(blocks.draft))).all()
    // Dans l'ordre de la page.
    drafts.sort((a, b) => keys.indexOf(a.key as never) - keys.indexOf(b.key as never))

    for (const { key, draft } of drafts) {
      const result = blockSchemas[key as keyof typeof blockSchemas].safeParse(draft)
      if (!result.success) throw new Error(`Brouillon invalide pour le bloc ${key} : publication annulée`, { cause: result.error })
      tx.update(blocks)
        .set({ published: result.data, publishedAt: now, publishedBy: userId, draft: null, draftAt: null, draftBy: null, revision: sql`${blocks.revision} + 1` })
        .where(eq(blocks.key, key))
        .run()
    }
    if (drafts.length) recordVersion(tx, page, keys, userId, now)
    return drafts.map(({ key }) => key)
  })
}

// Annule les modifications de la page : ses brouillons sont supprimés, la version
// publiée reste. Renvoie les clés annulées.
export function cancelPage(path: string, page: string): string[] {
  const keys = keysOf(page)
  const db = openWritableDatabase(path)
  return db.transaction((tx) => {
    const drafts = tx.select({ key: blocks.key }).from(blocks)
      .where(and(inArray(blocks.key, keys), isNotNull(blocks.draft))).all()
      .map(({ key }) => key)
      .sort((a, b) => keys.indexOf(a as never) - keys.indexOf(b as never))
    if (drafts.length) {
      tx.update(blocks)
        .set({ draft: null, draftAt: null, draftBy: null, revision: sql`${blocks.revision} + 1` })
        .where(inArray(blocks.key, drafts))
        .run()
    }
    return drafts
  })
}

// Pages qui ont des modifications non publiées (pastille de la barre latérale),
// dans l'ordre de l'éditeur.
export function pagesWithDrafts(path: string): string[] {
  const drafted = new Set(openWritableDatabase(path).select({ key: blocks.key }).from(blocks).where(isNotNull(blocks.draft)).all().map(({ key }) => key))
  return editorPages.filter(page => page.keys.some(key => drafted.has(key))).map(page => page.id)
}
