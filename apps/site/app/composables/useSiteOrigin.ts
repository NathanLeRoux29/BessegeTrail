// Domaine public du site (NUXT_PUBLIC_SITE_URL), à défaut celui de la requête :
// URL absolues des balises Open Graph, canoniques et données structurées.
export function useSiteOrigin(): string {
  return (useRuntimeConfig().public.siteUrl || useRequestURL().origin).replace(/\/$/, '')
}
