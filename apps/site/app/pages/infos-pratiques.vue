<script setup lang="ts">
// Infos pratiques : rendue par le composant du layer, aussi utilisé par l'aperçu
// de l'admin. Toujours accessible, même sections masquées (INF-02).
const { data: content } = await usePublishedContent()
</script>

<template>
  <InfosPage
    v-if="content"
    :content="content"
  />
</template>
