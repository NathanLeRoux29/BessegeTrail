<script setup lang="ts">
// Éléments communs à toutes les pages, à partir du contenu publié.
const { data: content } = await usePublishedContent()
if (!content.value) throw createError({ statusCode: 503, statusMessage: 'Contenu indisponible', fatal: true })
const published = content.value
const route = useRoute()
</script>

<template>
  <SiteFrame
    :content="published"
    :current-path="route.path"
  >
    <slot />
  </SiteFrame>
</template>
