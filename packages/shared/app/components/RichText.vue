<script setup lang="ts">
import { renderRichText } from '../../shared/content/rich-text'

// Seul moyen d'afficher un texte mis en forme : il est assaini au rendu (CNT-06),
// en plus de l'être à l'enregistrement.
const props = withDefaults(defineProps<{
  html: string
  // Niveau des intertitres : h3 sous un h2 de section, h2 sous un h1 seul (pages
  // légales), pour ne pas sauter de niveau (SOC-17).
  headingLevel?: 2 | 3
}>(), { headingLevel: 3 })

// Le HTML est assaini d'abord ; seul le nom de la balise h3 change ensuite.
const safeHtml = computed(() => {
  const html = renderRichText(props.html)
  return props.headingLevel === 2 ? html.replace(/<(\/?)h3\b/g, '<$1h2') : html
})
</script>

<template>
  <!-- eslint-disable vue/no-v-html -- assaini par renderRichText (CNT-06) -->
  <div
    class="rich-text"
    v-html="safeHtml"
  />
  <!-- eslint-enable vue/no-v-html -->
</template>

<style scoped>
.rich-text :deep(h2),
.rich-text :deep(h3) {
  margin: 1.4em 0 0.5em;
  font-size: 1.4rem;
}

.rich-text :deep(p),
.rich-text :deep(ul),
.rich-text :deep(ol) { margin: 0 0 1em; }

.rich-text :deep(a) {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.rich-text :deep(a:hover) { text-decoration-color: var(--color-primary); }

.rich-text > :deep(:first-child) { margin-top: 0; }

.rich-text > :deep(:last-child) { margin-bottom: 0; }
</style>
