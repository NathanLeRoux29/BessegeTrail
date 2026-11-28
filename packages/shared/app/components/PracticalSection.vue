<script setup lang="ts">
import type { PropType } from 'vue'
import type { BlockContent } from '#bessege/content/blocks'
import { formatFileSize } from '#bessege/content/files'
import type { SectionBackground } from '#bessege/content/sections'

// Section Sur place de la page Infos pratiques (INF-07 à INF-09) : blocs
// d'information avec leur icône, adresse du départ, carte et règlement.
defineProps({
  block: { type: Object as PropType<BlockContent<'infos.pratiques'>>, required: true },
  anchor: { type: String, required: true },
  background: { type: String as PropType<SectionBackground>, default: 'background' },
})

// Icônes de la liste fixe (infoIcons), décoratives.
const icons: Record<string, string> = {
  lieu: 'M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12ZM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  parking: 'M7 3h10a3 3 0 0 1 3 3v12a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3ZM10 17V8h3.5a2.5 2.5 0 0 1 0 5H10',
  dossard: 'M5 5h14a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2ZM7 9h.01M17 9h.01M8 15h8M10 12h4',
  horaire: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 7v5l3 2',
  douche: 'M4 4h6a6 6 0 0 1 6 6v1M12 11h8M14 15v1M17 15v2M20 15v1M14 19v1M17 20v1M20 19v1',
  restauration: 'M7 3v8a2 2 0 0 0 2 2v8M5 3v5M9 3v5M17 21V3c-2 1.5-3 4-3 7h3',
  info: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 11v6M12 7.5v.5',
}
</script>

<template>
  <PageSection
    :anchor="anchor"
    :title="block.title"
    :background="background"
    eyebrow="Le jour J"
  >
    <ul
      v-if="block.items.length"
      :class="['info-grid', `info-grid--${background}`]"
    >
      <li
        v-for="(item, index) in block.items"
        :key="index"
        class="info-card"
      >
        <div
          class="info-icon"
          :data-icon="item.icon"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
          ><path :d="icons[item.icon]" /></svg>
        </div>
        <h3>{{ item.title }}</h3>
        <p v-if="item.text">
          {{ item.text }}
        </p>
      </li>
    </ul>

    <div
      v-if="block.address || block.mapUrl || block.rules.src"
      class="info-footer"
    >
      <!-- INF-08 -->
      <address v-if="block.address">
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
        ><path :d="icons.lieu" /></svg>
        {{ block.address }}
      </address>
      <div class="actions">
        <AppButton
          v-if="block.mapUrl"
          variant="outline"
          :to="block.mapUrl"
          target="_blank"
          rel="noopener"
        >
          Voir sur la carte<span class="visually-hidden"> (nouvel onglet)</span>
        </AppButton>
        <!-- INF-09 -->
        <AppButton
          v-if="block.rules.src"
          :to="block.rules.src"
          download
          external
        >
          Télécharger le règlement (PDF, {{ formatFileSize(block.rules.size) }})
        </AppButton>
      </div>
    </div>
  </PageSection>
</template>

<style scoped>
.info-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.info-card {
  padding: 24px;
  background: var(--color-neutral);
  border-radius: var(--radius);
}

.info-grid--neutral .info-card { background: var(--color-background); }

.info-icon {
  display: grid;
  place-items: center;
  width: 48px;
  height: 48px;
  margin-bottom: 16px;
  color: var(--color-primary);
  background: var(--color-secondary);
  border-radius: 12px;
}

svg {
  width: 26px;
  height: 26px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.info-card h3 {
  margin: 0 0 8px;
  font-size: 1.45rem;
}

.info-card p {
  margin: 0;
  font-size: 1rem;
}

.info-footer {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 32px;
  align-items: center;
  justify-content: space-between;
  margin-top: 32px;
  padding: 24px;
  color: var(--color-background);
  background: var(--color-secondary);
  border-radius: var(--radius);
}

address {
  display: flex;
  gap: 12px;
  align-items: center;
  font-style: normal;
  font-weight: 600;
}

address svg {
  flex: none;
  width: 24px;
  height: 24px;
  color: var(--color-primary);
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}

@media (max-width: 900px) {
  .info-grid { grid-template-columns: repeat(2, 1fr); }
}

@media (max-width: 560px) {
  .info-grid { grid-template-columns: 1fr; }
}
</style>
