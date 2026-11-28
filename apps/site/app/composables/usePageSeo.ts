import type { MaybeRefOrGetter } from 'vue'
import type { PageSeo } from '#bessege/content/seo'

// Titre, description, Open Graph et URL canonique d'une page (SOC-21, SOC-22).
// Les adresses absolues partent de NUXT_PUBLIC_SITE_URL (domaine de production),
// à défaut de l'adresse de la requête.
export function usePageSeo(seo: MaybeRefOrGetter<PageSeo | null | undefined>) {
  const origin = (useRuntimeConfig().public.siteUrl || useRequestURL().origin).replace(/\/$/, '')
  const route = useRoute()
  const pageUrl = computed(() => `${origin}${route.path}`)
  const value = computed(() => toValue(seo))

  useSeoMeta({
    title: () => value.value?.title,
    description: () => value.value?.description,
    ogTitle: () => value.value?.title,
    ogDescription: () => value.value?.description,
    ogImage: () => value.value?.image ? `${origin}${value.value.image}` : undefined,
    ogUrl: pageUrl,
    ogType: 'website',
    twitterCard: 'summary_large_image',
  })
  useHead({ link: [{ rel: 'canonical', href: pageUrl }] })
}
