<script setup lang="ts">
// Page légale (SOC-08), rendue par le composant du layer.
const { data: content } = await usePublishedContent()
</script>

<template>
  <LegalPage
    v-if="content"
    :page="content['page.mentions-legales']"
  />
</template>
