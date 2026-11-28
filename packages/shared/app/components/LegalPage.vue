<script setup lang="ts">
import type { PropType } from 'vue'
import type { BlockContent } from '#bessege/content/blocks'

// Page légale (SOC-08) : mentions légales ou politique de confidentialité, titre
// et texte mis en forme modifiables dans le back-office.
defineProps({
  page: { type: Object as PropType<BlockContent<'page.mentions-legales'>>, required: true },
})
</script>

<template>
  <div>
    <section class="legal-hero">
      <div class="container">
        <h1>{{ page.title }}</h1>
      </div>
    </section>
    <div class="container legal-body">
      <RichText
        :html="page.text"
        :heading-level="2"
      />
    </div>
  </div>
</template>

<style scoped>
.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 var(--gutter);
}

.legal-hero {
  padding: 72px 0 56px;
  color: var(--color-background);
  background: var(--color-secondary);
}

h1 {
  margin: 0;
  font-size: clamp(2.6rem, 7vw, 4.5rem);
  color: var(--color-background);
}

.legal-body {
  max-width: calc(760px + 2 * var(--gutter));
  margin-inline: 0;
  padding-block: clamp(48px, 7vw, 88px);
}

@media (min-width: 1200px) {
  .legal-body { margin-inline: calc((100% - 1200px) / 2); }
}
</style>
