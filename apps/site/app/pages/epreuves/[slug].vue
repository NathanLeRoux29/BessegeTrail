<script setup lang="ts">
import { pageSeo } from '#bessege/content/seo'
import { raceJsonLd } from '#bessege/content/structured-data'
import { adjacentRaces } from '#bessege/content/races'
import { races, type RaceSlug } from '#bessege/content/site'

// Page d'une épreuve : rendue par le composant du layer, aussi utilisé par l'aperçu
// de l'admin. Une épreuve inconnue ou masquée renvoie une 404 (EPR-11).
const slug = String(useRoute().params.slug) as RaceSlug
if (!races.some(race => race.slug === slug)) {
  throw createError({ statusCode: 404, statusMessage: 'Épreuve introuvable', fatal: true })
}
const { data: content } = await usePublishedContent()
if (content.value && !content.value[`race.${slug}`].visible) {
  throw createError({ statusCode: 404, statusMessage: 'Épreuve introuvable', fatal: true })
}
const race = computed(() => content.value && { ...content.value[`race.${slug}`], slug })
const adjacent = computed(() => content.value ? adjacentRaces(content.value, slug) : { previous: null, next: null })
usePageSeo(() => content.value && pageSeo(content.value, { kind: 'race', slug }))
// EPR-13 : l'épreuve, rattachée à l'événement.
const origin = useSiteOrigin()
useJsonLd(() => content.value && raceJsonLd(content.value, slug, origin))
</script>

<template>
  <RacePage
    v-if="race && content"
    :race="race"
    :event-name="content.settings.eventName"
    :previous="adjacent.previous"
    :next="adjacent.next"
  />
</template>
