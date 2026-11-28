<script setup lang="ts">
import type { PublishedContent } from '#bessege/content/blocks'
import { frenchNumber } from '#bessege/content/races'
import { races } from '#bessege/content/site'

// Épreuves de la section Les épreuves de l'accueil : état en ligne (visible ou
// masquée) et lien vers l'éditeur de chacune, où elle se modifie.
const { data: content } = useFetch<PublishedContent>('/api/content', { key: 'race-links' })
const links = computed(() => races.map(({ slug }) => {
  const race = content.value?.[`race.${slug}`]
  return {
    slug,
    name: race?.name ?? slug,
    distance: race?.distance ? `${frenchNumber.format(race.distance)} km` : '',
    visible: race?.visible ?? false,
  }
}))
</script>

<template>
  <div class="field">
    <span class="label">Cartes des épreuves</span>
    <ul class="race-links">
      <li
        v-for="link in links"
        :key="link.slug"
      >
        <NuxtLink :to="`/pages/epreuve-${link.slug}`">
          <strong>{{ link.name }}<template v-if="link.distance"> · {{ link.distance }}</template></strong>
          <span :class="['badge', link.visible ? 'badge--ok' : 'badge--muted']">{{ link.visible ? 'Visible' : 'Masquée' }}</span>
          <AdminIcon name="chevron" />
        </NuxtLink>
      </li>
    </ul>
    <p class="help">
      Chaque épreuve se modifie sur sa propre page. État affiché : la version en ligne.
    </p>
  </div>
</template>

<style scoped>
.label {
  font-size: 0.9rem;
  font-weight: 600;
}

.race-links {
  display: grid;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

a {
  display: flex;
  gap: 10px;
  align-items: center;
  min-height: 44px;
  padding: 8px 12px;
  color: var(--color-text);
  text-decoration: none;
  background: var(--color-background);
  border: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
  border-radius: 8px;
}

a:hover { border-color: var(--color-secondary); }

strong {
  flex: 1;
  font-size: 0.9rem;
}

.badge {
  padding: 2px 10px;
  font-size: 0.75rem;
  font-weight: 650;
  border-radius: 99px;
}

.badge--ok {
  color: var(--color-ok);
  background: var(--color-ok-bg);
}

.badge--muted {
  color: color-mix(in srgb, var(--color-text) 85%, transparent);
  background: color-mix(in srgb, var(--color-neutral) 70%, var(--color-background));
}

.help {
  margin: 0;
  font-size: 0.8rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}
</style>
