import { sitemapPaths, sitemapXml } from '#bessege/content/sitemap'

// SOC-23 : pages publiques, d'après le contenu publié.
export default defineEventHandler((event) => {
  const content = publishedContentOr503(event)
  setResponseHeader(event, 'content-type', 'application/xml; charset=utf-8')
  return sitemapXml(siteOrigin(event), sitemapPaths(content))
})
