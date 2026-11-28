<script setup lang="ts">
import { editorPages } from '#bessege/content/pages'

// Éditeur d'une page (spec 06) : mise en page en deux colonnes à venir (#49).
const route = useRoute()
const page = editorPages.find(candidate => candidate.id === route.params.page)
if (!page) throw createError({ statusCode: 404, statusMessage: 'Page inconnue', fatal: true })
useHead({ title: `${page.label} · Back-office du Trail de Bessèges` })
</script>

<template>
  <div class="page">
    <h1>{{ page!.label }}</h1>
    <p>L’éditeur de cette page arrive bientôt.</p>
  </div>
</template>

<style scoped>
.page { padding: 28px clamp(20px, 3vw, 40px); }

h1 {
  font-family: var(--font-text);
  font-size: 1.5rem;
  text-transform: none;
  color: var(--color-text);
}
</style>
