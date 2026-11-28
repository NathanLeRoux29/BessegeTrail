<script setup lang="ts">
import { pageSeo } from '#bessege/content/seo'

// Accueil : rendu par le composant du layer, aussi utilisé par l'aperçu de l'admin.
const { data: content } = await usePublishedContent()

usePageSeo(() => content.value && pageSeo(content.value, { kind: 'home' }))
</script>

<template>
  <HomePage
    v-if="content"
    :content="content"
  />
</template>
