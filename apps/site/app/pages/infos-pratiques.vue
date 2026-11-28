<script setup lang="ts">
import { pageSeo } from '#bessege/content/seo'
import { faqJsonLd, jsonLdScript } from '#bessege/content/structured-data'

// Infos pratiques : rendue par le composant du layer, aussi utilisé par l'aperçu
// de l'admin. Toujours accessible, même sections masquées (INF-02).
const { data: content } = await usePublishedContent()

// INF-12 : questions de la FAQ pour les résultats enrichis des moteurs de recherche.
const faq = computed(() => content.value && faqJsonLd(content.value['infos.faq']))
useHead({
  script: computed(() => faq.value ? [{ type: 'application/ld+json', innerHTML: jsonLdScript(faq.value) }] : []),
})
usePageSeo(() => content.value && pageSeo(content.value, { kind: 'infos' }))
</script>

<template>
  <InfosPage
    v-if="content"
    :content="content"
  />
</template>
