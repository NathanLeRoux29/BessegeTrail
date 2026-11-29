<script setup lang="ts">
import type { PropType } from 'vue'
import { statsAttributes } from '#bessege/content/stats'
import { frenchNumber, gpxFileName, raceFigures, type VisibleRace } from '#bessege/content/races'

// Page d'une épreuve (spec 03), rendue par le site avec le contenu publié et par
// l'aperçu de l'admin avec les brouillons : bannière (EPR-01), chiffres clés
// (EPR-02), parcours et informations complémentaires (EPR-03), tracé et profil
// (EPR-04), encadré Inscription avec le GPX (EPR-05) et les boutons externes
// (EPR-06 à EPR-08), lien vers toutes les épreuves (EPR-09), épreuves voisines
// (EPR-10).
const props = defineProps({
  race: { type: Object as PropType<VisibleRace>, required: true },
  // Nom de l'événement, pour le nom du GPX téléchargé.
  eventName: { type: String, required: true },
  // Épreuves visibles voisines (EPR-10), absentes au bout de la liste.
  previous: { type: Object as PropType<VisibleRace | null>, default: null },
  next: { type: Object as PropType<VisibleRace | null>, default: null },
})

const figures = computed(() => raceFigures(props.race))
const eyebrow = computed(() => [props.race.type, props.race.distance === null ? '' : `${frenchNumber.format(props.race.distance)} km`].filter(Boolean).join(' · '))
const maps = computed(() => [
  { image: props.race.route, caption: 'Tracé' },
  { image: props.race.profile, caption: 'Profil' },
].filter(map => map.image.src))
</script>

<template>
  <div>
    <section class="race-hero">
      <ResponsiveImage
        v-bind="race.image"
        class="race-hero__image"
        alt=""
        priority
      />
      <div class="container">
        <NuxtLink
          class="breadcrumb"
          to="/#epreuves"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
          ><path d="M19 12H5M11 6l-6 6 6 6" /></svg>
          Toutes les épreuves
        </NuxtLink>
        <span class="eyebrow">{{ eyebrow }}</span>
        <h1>{{ race.name }}</h1>
      </div>
    </section>

    <div
      v-if="figures.length"
      class="container"
    >
      <ul class="figures">
        <li
          v-for="figure in figures"
          :key="figure.label"
          class="figure-card"
        >
          <span>{{ figure.label }}</span>{{ ' ' }}<strong>{{ figure.value }}</strong>
        </li>
      </ul>
    </div>

    <div class="container race-layout">
      <div>
        <h2>Le parcours</h2>
        <RichText
          v-if="race.description"
          class="race-description"
          :html="race.description"
        />
        <div
          v-if="race.extra"
          class="extra-box"
        >
          <h2>Informations complémentaires</h2>
          <RichText :html="race.extra" />
        </div>
        <div
          v-if="maps.length"
          class="maps"
        >
          <figure
            v-for="map in maps"
            :key="map.caption"
          >
            <ResponsiveImage
              v-bind="map.image"
              sizes="(max-width: 860px) 100vw, 400px"
            />
            <figcaption>{{ map.caption }}</figcaption>
          </figure>
        </div>
      </div>

      <aside
        class="race-aside"
        aria-label="Inscription et fichiers"
      >
        <h2>Inscription</h2>
        <p
          v-if="race.price"
          class="price"
        >
          {{ race.price }}
        </p>
        <!-- EPR-06 à EPR-08 : liens externes, nom accessible explicite. -->
        <AppButton
          v-if="race.registerUrl"
          v-bind="statsAttributes('register', race.name)"
          :to="race.registerUrl"
          target="_blank"
          rel="noopener"
        >
          S’inscrire<span class="visually-hidden"> : {{ race.name }} (nouvel onglet)</span>
        </AppButton>
        <p
          v-else
          class="note"
        >
          Les inscriptions ouvriront prochainement.
        </p>
        <AppButton
          v-if="race.resultsUrl"
          v-bind="statsAttributes('results', race.name)"
          variant="secondary"
          :to="race.resultsUrl"
          target="_blank"
          rel="noopener"
        >
          Voir les résultats<span class="visually-hidden"> : {{ race.name }} (nouvel onglet)</span>
        </AppButton>
        <AppButton
          v-if="race.gpx.src"
          variant="outline"
          :to="race.gpx.src"
          :download="gpxFileName(eventName, race)"
          external
        >
          Télécharger le GPX
        </AppButton>
      </aside>
    </div>

    <div
      v-if="previous || next"
      class="container"
    >
      <nav
        class="race-pager"
        aria-label="Autres épreuves"
      >
        <NuxtLink
          v-if="previous"
          class="race-pager__previous"
          :to="`/epreuves/${previous.slug}`"
        >
          <span><span aria-hidden="true">← </span>Épreuve précédente</span>{{ ' ' }}<strong>{{ previous.name }}</strong>
        </NuxtLink>
        <NuxtLink
          v-if="next"
          class="race-pager__next"
          :to="`/epreuves/${next.slug}`"
        >
          <span>Épreuve suivante<span aria-hidden="true"> →</span></span>{{ ' ' }}<strong>{{ next.name }}</strong>
        </NuxtLink>
      </nav>
    </div>
  </div>
</template>

<style scoped>
.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 var(--gutter);
}

/* EPR-01 : bannière, même voile que l'accueil (ACC-06). */
.race-hero {
  position: relative;
  isolation: isolate;
  display: flex;
  align-items: flex-end;
  min-height: min(62vh, 600px);
  padding: clamp(96px, 14vh, 160px) 0 clamp(64px, 10vh, 112px);
  color: var(--color-background);
  background: var(--color-secondary);
}

.race-hero__image {
  position: absolute;
  inset: 0;
  z-index: -2;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.race-hero::before {
  position: absolute;
  inset: 0;
  z-index: -1;
  content: '';
  background: linear-gradient(180deg, color-mix(in srgb, var(--color-secondary) 70%, transparent) 0%, color-mix(in srgb, var(--color-secondary) 92%, transparent) 100%);
}

.race-hero .container {
  display: grid;
  justify-items: start;
  width: 100%;
}

/* EPR-09 */
.breadcrumb {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  margin-bottom: 8px;
  font-weight: 600;
  color: var(--color-background);
  text-decoration: none;
}

.breadcrumb:hover { text-decoration: underline; }

.breadcrumb svg {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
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
  margin: 18px 0 0;
  font-size: clamp(3rem, 9vw, 6.5rem);
  color: var(--color-background);
}

/* EPR-02 : cartes qui chevauchent le bas de la bannière. */
.figures {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(0, 1fr));
  gap: 12px;
  margin: calc(-1 * clamp(32px, 5vw, 56px)) 0 0;
  padding: 0;
  list-style: none;
}

.figure-card {
  padding: 20px;
  background: var(--color-background);
  border-top: 4px solid var(--color-primary);
  border-radius: var(--radius);
  box-shadow: 0 12px 30px color-mix(in srgb, var(--color-secondary) 14%, transparent);
}

.figure-card span {
  display: block;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.figure-card strong {
  display: block;
  margin-top: 4px;
  font-family: var(--font-title);
  font-size: 2rem;
  font-weight: 800;
  line-height: 1.05;
  color: var(--color-secondary);
  overflow-wrap: break-word;
}

.race-layout {
  display: grid;
  grid-template-columns: 1fr 340px;
  gap: clamp(32px, 5vw, 64px);
  align-items: start;
  padding-block: clamp(64px, 9vw, 112px);
}

.race-layout h2 {
  margin: 0 0 20px;
  font-size: clamp(2.4rem, 5vw, 3.6rem);
}

/* EPR-03 */
.extra-box {
  margin-top: 32px;
  padding: 24px;
  background: var(--color-neutral);
  border-left: 4px solid var(--color-primary);
  border-radius: 0 var(--radius) var(--radius) 0;
}

.race-layout .extra-box h2 {
  margin-bottom: 12px;
  font-size: 1.8rem;
}

/* EPR-04 */
.maps {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 20px;
  margin-top: 48px;
}

.maps figure {
  margin: 0;
  overflow: hidden;
  background: var(--color-background);
  border: 1px solid var(--color-neutral);
  border-radius: var(--radius);
}

.maps img {
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: contain;
}

.maps figcaption {
  padding: 12px 16px;
  font-weight: 600;
  color: var(--color-secondary);
  border-top: 1px solid var(--color-neutral);
}

.race-aside {
  position: sticky;
  top: calc(var(--header-height) + 24px);
  display: grid;
  gap: 12px;
  padding: 24px;
  background: var(--color-neutral);
  border-radius: var(--radius);
}

.race-layout .race-aside h2 {
  margin: 0;
  font-size: 1.6rem;
}

.price {
  margin: 0 0 8px;
  font-weight: 600;
}

.race-aside .button { width: 100%; }

.note {
  margin: 4px 0 0;
  font-size: 0.9rem;
}

/* EPR-10 */
.race-pager {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  justify-content: space-between;
  padding: 28px 0 clamp(64px, 9vw, 112px);
  border-top: 1px solid var(--color-neutral);
}

.race-pager a {
  display: grid;
  gap: 2px;
  color: var(--color-secondary);
  text-decoration: none;
}

.race-pager a:hover strong { text-decoration: underline; }

.race-pager span {
  font-size: 0.85rem;
  letter-spacing: 0.1em;
  text-transform: uppercase;
}

.race-pager strong {
  font-family: var(--font-title);
  font-size: 1.5rem;
  font-weight: 800;
  text-transform: uppercase;
}

.race-pager__next {
  margin-left: auto;
  text-align: right;
}

@media (max-width: 960px) {
  .race-layout { grid-template-columns: 1fr; }

  .race-aside { position: static; }
}

@media (max-width: 860px) {
  .maps { grid-template-columns: 1fr; }
}

@media (max-width: 760px) {
  .figures { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}

/* SOC-10 : un tarif en toutes lettres (« Participation libre ») tient à 320 px. */
@media (max-width: 400px) {
  .figure-card { padding: 16px 14px; }

  .figure-card strong { font-size: 1.5rem; }
}

@media (max-width: 360px) {
  .figure-card strong { font-size: 1.25rem; }
}
</style>
