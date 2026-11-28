<script setup lang="ts">
import { pageSeo } from '#bessege/content/seo'

// Page légale (SOC-08), rendue par le composant du layer.
const { data: content } = await usePublishedContent()
usePageSeo(() => content.value && pageSeo(content.value, { kind: 'legal', key: 'page.confidentialite' }))
</script>

<template>
  <LegalPage
    v-if="content"
    :page="content['page.confidentialite']"
  />
</template>
