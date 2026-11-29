import { pageBlockKeys } from '#bessege/content/pages'

// CNT-14 : les versions publiées de la page, la plus récente en premier.
export default defineEventHandler((event) => {
  const page = getRouterParam(event, 'page') ?? ''
  if (!pageBlockKeys(page)) throw createError({ statusCode: 404, message: `Page inconnue : ${page}` })
  return listVersions(useRuntimeConfig(event).databasePath, page)
})
