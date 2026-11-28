import { robotsTxt } from '#bessege/content/sitemap'

// SOC-23 : indexation autorisée, sitemap référencé.
export default defineEventHandler((event) => {
  setResponseHeader(event, 'content-type', 'text/plain; charset=utf-8')
  return robotsTxt(siteOrigin(event))
})
