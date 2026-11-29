// DSH-02 : le site public répond-il ? Santé du site, 5 secondes au plus.
export default defineEventHandler(async (event) => {
  const { siteHealthUrl, public: { siteUrl } } = useRuntimeConfig(event)
  const url = siteHealthUrl || (siteUrl ? `${siteUrl.replace(/\/$/, '')}/api/health` : '')
  return siteIndicator(await isSiteOnline(url))
})
