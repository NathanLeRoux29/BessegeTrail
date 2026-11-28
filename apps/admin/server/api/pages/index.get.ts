import { editorPages } from '#bessege/content/pages'

// Pages de l'éditeur, avec leur état : modifications non publiées ou non.
export default defineEventHandler((event) => {
  const drafted = new Set(pagesWithDrafts(useRuntimeConfig(event).databasePath))
  return editorPages.map(({ id, label }) => ({ id, label, hasDraft: drafted.has(id) }))
})
