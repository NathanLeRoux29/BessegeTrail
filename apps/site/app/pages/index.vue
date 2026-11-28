<script setup lang="ts">
import { pageSeo } from '#bessege/content/seo'
import { eventJsonLd } from '#bessege/content/structured-data'

// Accueil : rendu par le composant du layer, aussi utilisé par l'aperçu de l'admin.
const { data: content } = await usePublishedContent()

usePageSeo(() => content.value && pageSeo(content.value, { kind: 'home' }))
// SOC-24 : l'événement pour les moteurs de recherche.
const origin = useSiteOrigin()
useJsonLd(() => content.value && eventJsonLd(content.value, origin))
</script>

<template>
  <HomePage
    v-if="content"
    :content="content"
  />
</template>
