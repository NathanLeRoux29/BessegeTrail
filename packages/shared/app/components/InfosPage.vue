<script setup lang="ts">
import type { PropType } from 'vue'
import type { PublishedContent } from '#bessege/content/blocks'
import { infosSectionKeys, shownSections } from '#bessege/content/sections'

// Page Infos pratiques (spec 10), rendue par le site avec le contenu publié et par
// l'aperçu de l'admin avec les brouillons. Mêmes règles de sections que l'accueil
// (INF-01) ; l'en-tête reste affiché même si les deux sections sont masquées
// (INF-02).
const props = defineProps({
  content: { type: Object as PropType<PublishedContent>, required: true },
})

const page = computed(() => props.content['infos.page'])
const sections = computed(() => shownSections(infosSectionKeys, props.content))
const dateAndPlace = computed(() => [props.content.settings.dateLabel, props.content.settings.place].filter(Boolean).join(' · '))
</script>

<template>
  <div>
    <!-- INF-05 -->
    <section class="page-hero">
      <div class="container">
        <span
          v-if="dateAndPlace"
          class="eyebrow"
        >{{ dateAndPlace }}</span>
        <h1>{{ page.title }}</h1>
        <p v-if="page.intro">
          {{ page.intro }}
        </p>
        <!-- INF-06 : raccourcis seulement si les deux sections sont rendues. -->
        <nav
          v-if="sections.length > 1"
          class="page-anchors"
          aria-label="Sur cette page"
        >
          <ul>
            <li
              v-for="section in sections"
              :key="section.key"
            >
              <a :href="`#${section.anchor}`">{{ content[section.key].title }}</a>
            </li>
          </ul>
        </nav>
      </div>
    </section>

    <template
      v-for="section in sections"
      :key="section.key"
    >
      <PracticalSection
        v-if="section.key === 'infos.pratiques'"
        :block="content['infos.pratiques']"
        :anchor="section.anchor"
        :background="section.background"
      />
      <!-- Questions fréquentes à venir (#32). -->
      <PageSection
        v-else
        :anchor="section.anchor"
        :title="content[section.key].title"
        :background="section.background"
      />
    </template>
  </div>
</template>

<style scoped>
.page-hero {
  padding: clamp(56px, 9vw, 96px) 0 clamp(40px, 6vw, 64px);
  color: var(--color-background);
  background: var(--color-secondary);
}

.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 var(--gutter);
}

.eyebrow {
  display: inline-flex;
  align-items: center;
  gap: 12px;
  font-family: var(--font-title);
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

.eyebrow::before {
  width: 32px;
  height: 3px;
  content: '';
  background: var(--color-primary);
}

h1 {
  margin: 16px 0 18px;
  font-size: clamp(3rem, 9vw, 6rem);
  color: var(--color-background);
}

.page-hero p {
  max-width: 680px;
  margin: 0;
  font-size: 1.15rem;
}

.page-anchors ul {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 28px 0 0;
  padding: 0;
  list-style: none;
}

.page-anchors a {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 8px 18px;
  font-weight: 600;
  color: var(--color-background);
  text-decoration: none;
  border: 2px solid color-mix(in srgb, var(--color-background) 40%, transparent);
  border-radius: 999px;
}

.page-anchors a:hover {
  color: var(--color-secondary);
  background: var(--color-background);
}
</style>
