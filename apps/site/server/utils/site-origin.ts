import type { H3Event } from 'h3'

// Domaine public du site (NUXT_PUBLIC_SITE_URL), à défaut celui de la requête.
export function siteOrigin(event: H3Event): string {
  return (useRuntimeConfig(event).public.siteUrl || getRequestURL(event).origin).replace(/\/$/, '')
}
