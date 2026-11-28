<script setup lang="ts">
import type { PropType } from 'vue'
import type { BlockContent } from '#bessege/content/blocks'
import type { SectionBackground } from '#bessege/content/sections'

// Section Questions fréquentes de la page Infos pratiques (INF-10, INF-11) :
// questions dépliables en details/summary, utilisables sans JavaScript.
defineProps({
  block: { type: Object as PropType<BlockContent<'infos.faq'>>, required: true },
  anchor: { type: String, required: true },
  background: { type: String as PropType<SectionBackground>, default: 'background' },
})
</script>

<template>
  <PageSection
    :anchor="anchor"
    :title="block.title"
    :background="background"
    eyebrow="Vous vous demandez"
  >
    <div :class="['faq-list', `faq-list--${background}`]">
      <details
        v-for="(item, index) in block.items"
        :key="index"
      >
        <summary>{{ item.question }}</summary>
        <RichText :html="item.answer" />
      </details>
    </div>
  </PageSection>
</template>

<style scoped>
.faq-list {
  display: grid;
  gap: 12px;
  max-width: 860px;
}

details {
  background: var(--color-neutral);
  border-radius: var(--radius);
}

.faq-list--neutral details { background: var(--color-background); }

summary {
  display: flex;
  gap: 16px;
  align-items: center;
  justify-content: space-between;
  min-height: 44px;
  padding: 20px 24px;
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--color-secondary);
  list-style: none;
  cursor: pointer;
}

summary::-webkit-details-marker { display: none; }

/* « + » qui pivote en « × » ; décoratif, ignoré par les lecteurs d'écran. */
summary::after {
  display: grid;
  flex: none;
  place-items: center;
  width: 32px;
  height: 32px;
  font-size: 1.4rem;
  line-height: 1;
  color: var(--color-background);
  content: '+' / '';
  background: var(--color-secondary);
  border-radius: 999px;
  transition: transform 0.2s ease;
}

details[open] summary::after { transform: rotate(45deg); }

details .rich-text { padding: 0 24px 22px; }
</style>
