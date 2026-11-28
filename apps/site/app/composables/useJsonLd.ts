import type { MaybeRefOrGetter } from 'vue'
import { jsonLdScript } from '#bessege/content/structured-data'

// Données structurées JSON-LD de la page (INF-12, SOC-24, EPR-13) ; rien si null.
export function useJsonLd(data: MaybeRefOrGetter<unknown>) {
  useHead({
    script: computed(() => {
      const value = toValue(data)
      return value ? [{ type: 'application/ld+json', innerHTML: jsonLdScript(value) }] : []
    }),
  })
}
