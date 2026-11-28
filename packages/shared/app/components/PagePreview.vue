<script setup lang="ts">
import type { PublishedContent } from '#bessege/content/blocks'
import { adjacentRaces } from '#bessege/content/races'
import { races, type RaceSlug } from '#bessege/content/site'

// Page du site telle qu'elle s'affichera, pour l'aperçu de l'éditeur (EDI-04) :
// les mêmes composants que le site, avec le contenu passé par l'admin. Une
// épreuve masquée s'affiche quand même ; les éléments communs ont l'accueil comme
// aperçu (EDI-03).
const props = defineProps<{
  page: string
  content: PublishedContent
}>()

const raceSlug = computed(() => races.find(race => `epreuve-${race.slug}` === props.page)?.slug as RaceSlug | undefined)
const race = computed(() => raceSlug.value && { ...props.content[`race.${raceSlug.value}`], slug: raceSlug.value })
const adjacent = computed(() => raceSlug.value ? adjacentRaces(props.content, raceSlug.value) : { previous: null, next: null })
const path = computed(() => {
  if (raceSlug.value) return `/epreuves/${raceSlug.value}`
  if (['infos-pratiques', 'mentions-legales', 'confidentialite'].includes(props.page)) return `/${props.page}`
  return '/'
})
</script>

<template>
  <SiteFrame
    :content="content"
    :current-path="path"
  >
    <RacePage
      v-if="race"
      :race="race"
      :event-name="content.settings.eventName"
      :previous="adjacent.previous"
      :next="adjacent.next"
    />
    <InfosPage
      v-else-if="page === 'infos-pratiques'"
      :content="content"
    />
    <LegalPage
      v-else-if="page === 'mentions-legales'"
      :page="content['page.mentions-legales']"
    />
    <LegalPage
      v-else-if="page === 'confidentialite'"
      :page="content['page.confidentialite']"
    />
    <HomePage
      v-else
      :content="content"
    />
  </SiteFrame>
</template>
