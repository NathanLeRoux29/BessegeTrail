<script setup lang="ts">
// Fréquentation du site (DSH-06 à DSH-08), mesurée sans cookie par Umami. Si
// Umami ne répond pas, un message ; le reste du tableau de bord fonctionne (DSH-10).
interface Bar {
  label: string
  value: number
}

interface Stats {
  visitors: number
  pageviews: number
  registerClicks: number
  perDay: { date: string, visitors: number }[]
  topPages: Bar[]
  registerByRace: Bar[]
  referrers: Bar[]
  devices: Bar[]
}

const periods = [['7j', '7 jours'], ['30j', '30 jours'], ['tout', 'Depuis le début']] as const
const period = ref<typeof periods[number][0]>('30j')
const { data: stats, error } = useFetch<Stats>('/api/dashboard/stats', { query: { periode: period }, server: false, lazy: true })

const number = new Intl.NumberFormat('fr-FR')
const shortDate = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' })
const longDate = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

// DSH-07 : courbe des visiteurs par jour (dessin), le tableau donne les valeurs.
const chart = computed(() => {
  const days = stats.value?.perDay ?? []
  const max = Math.max(1, ...days.map(day => day.visitors))
  const x = (index: number) => days.length > 1 ? (index / (days.length - 1)) * 600 : 300
  const y = (value: number) => 190 - (value / max) * 180
  const line = days.map((day, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)},${y(day.visitors).toFixed(1)}`).join(' ')
  return { max, line, area: days.length ? `${line} L${x(days.length - 1).toFixed(1)},190 L${x(0).toFixed(1)},190 Z` : '' }
})

const figures = computed(() => stats.value && [
  { label: 'Visiteurs uniques', value: stats.value.visitors },
  { label: 'Pages vues', value: stats.value.pageviews },
  { label: 'Clics « S’inscrire »', value: stats.value.registerClicks },
])

// DSH-08 : provenances et appareils en part du total.
const lists = computed(() => stats.value && [
  { title: 'Pages les plus vues', bars: stats.value.topPages, percent: false },
  { title: 'Clics d’inscription par épreuve', bars: stats.value.registerByRace, percent: false },
  { title: 'Provenance', bars: stats.value.referrers, percent: true },
  { title: 'Appareils', bars: stats.value.devices, percent: true },
])

const widthOf = (bars: Bar[], bar: Bar) => `${(bar.value / Math.max(1, ...bars.map(item => item.value))) * 100}%`
const shareOf = (bars: Bar[], bar: Bar) => `${Math.round((bar.value / Math.max(1, bars.reduce((sum, item) => sum + item.value, 0))) * 100)} %`
</script>

<template>
  <section
    class="card"
    aria-labelledby="frequentation"
  >
    <div class="card-head">
      <div>
        <h2 id="frequentation">
          Fréquentation
        </h2>
        <p>Mesure sans cookie.</p>
      </div>
      <div
        class="segmented"
        role="group"
        aria-label="Période"
      >
        <button
          v-for="[value, label] in periods"
          :key="value"
          type="button"
          :aria-pressed="period === value"
          @click="period = value"
        >
          {{ label }}
        </button>
      </div>
    </div>

    <p
      v-if="error"
      class="unavailable"
    >
      Statistiques indisponibles pour le moment
    </p>
    <p
      v-else-if="!stats"
      class="unavailable"
    >
      Chargement des statistiques…
    </p>
    <div
      v-else
      class="body"
    >
      <dl class="figures">
        <div
          v-for="figure in figures"
          :key="figure.label"
        >
          <dt>{{ figure.label }}</dt>
          <dd>{{ number.format(figure.value) }}</dd>
        </div>
      </dl>

      <figure class="chart">
        <figcaption>Visiteurs par jour</figcaption>
        <svg
          viewBox="0 0 600 200"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            class="chart-area"
            :d="chart.area"
          />
          <path
            class="chart-line"
            :d="chart.line"
          />
        </svg>
        <div
          v-if="stats.perDay.length"
          class="chart-axis"
          aria-hidden="true"
        >
          <span>{{ shortDate.format(new Date(stats.perDay[0]!.date)) }}</span>
          <span>max. {{ number.format(chart.max) }}</span>
          <span>{{ shortDate.format(new Date(stats.perDay.at(-1)!.date)) }}</span>
        </div>
        <details>
          <summary>Voir le tableau des visiteurs par jour</summary>
          <div class="table-scroll">
            <table>
              <caption class="visually-hidden">
                Visiteurs par jour
              </caption>
              <thead>
                <tr>
                  <th scope="col">
                    Jour
                  </th>
                  <th
                    scope="col"
                    class="num"
                  >
                    Visiteurs
                  </th>
                </tr>
              </thead>
              <tbody>
                <tr
                  v-for="day in stats.perDay"
                  :key="day.date"
                >
                  <td>{{ longDate.format(new Date(day.date)) }}</td>
                  <td class="num">
                    {{ number.format(day.visitors) }}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </details>
      </figure>

      <div class="lists">
        <div
          v-for="list in lists"
          :key="list.title"
        >
          <h3>{{ list.title }}</h3>
          <ul
            v-if="list.bars.length"
            class="bars"
          >
            <li
              v-for="bar in list.bars"
              :key="bar.label"
            >
              <span class="bar-label"><span>{{ bar.label }}</span><span>{{ list.percent ? shareOf(list.bars, bar) : number.format(bar.value) }}</span></span>
              <span
                class="bar-track"
                aria-hidden="true"
              ><span
                class="bar-fill"
                :style="{ width: widthOf(list.bars, bar) }"
              /></span>
            </li>
          </ul>
          <p
            v-else
            class="empty"
          >
            Pas encore de données.
          </p>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.card {
  margin-bottom: 20px;
  background: var(--color-background);
  border: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
  border-radius: var(--radius);
}

.card-head {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
}

h2,
h3 {
  margin: 0;
  font-family: var(--font-text);
  text-transform: none;
  color: var(--color-text);
}

h2 { font-size: 1.05rem; }

h3 {
  margin-bottom: 10px;
  font-size: 0.92rem;
}

.card-head p {
  margin: 2px 0 0;
  font-size: 0.8rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

.segmented {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  background: color-mix(in srgb, var(--color-neutral) 70%, var(--color-background));
  border-radius: 9px;
}

.segmented button {
  min-height: 38px;
  padding: 6px 12px;
  font: 600 0.84rem var(--font-text);
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
}

.segmented button[aria-pressed='true'] {
  color: var(--color-text);
  background: var(--color-background);
  box-shadow: 0 1px 3px color-mix(in srgb, var(--color-text) 12%, transparent);
}

.unavailable {
  margin: 0;
  padding: 20px;
  color: color-mix(in srgb, var(--color-text) 85%, transparent);
}

.body {
  display: grid;
  gap: 20px;
  padding: 20px;
}

.figures {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin: 0;
}

.figures div {
  padding: 16px 18px;
  border: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
  border-radius: 8px;
}

dt {
  font-size: 0.85rem;
  font-weight: 500;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

dd {
  margin: 4px 0 0;
  font-size: 2rem;
  font-weight: 650;
  line-height: 1.15;
}

.chart { margin: 0; }

figcaption {
  margin-bottom: 8px;
  font-size: 0.92rem;
  font-weight: 650;
}

svg {
  display: block;
  width: 100%;
  height: 180px;
}

.chart-area { fill: color-mix(in srgb, var(--color-secondary) 12%, transparent); }

.chart-line {
  fill: none;
  stroke: var(--color-secondary);
  stroke-width: 2;
  vector-effect: non-scaling-stroke;
}

.chart-axis {
  display: flex;
  justify-content: space-between;
  font-size: 0.75rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

details { margin-top: 10px; }

summary {
  min-height: 44px;
  padding: 10px 0;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.table-scroll {
  max-height: 260px;
  overflow: auto;
}

table {
  width: 100%;
  font-size: 0.84rem;
  border-collapse: collapse;
}

th,
td {
  padding: 6px 10px;
  text-align: left;
  border-bottom: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
}

.num {
  font-variant-numeric: tabular-nums;
  text-align: right;
}

.lists {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 24px;
}

.bars {
  display: grid;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bars li {
  display: grid;
  gap: 4px;
}

.bar-label {
  display: flex;
  gap: 12px;
  justify-content: space-between;
  font-size: 0.86rem;
}

.bar-label span:last-child {
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

.bar-track { height: 10px; }

.bar-fill {
  display: block;
  min-width: 4px;
  height: 10px;
  background: var(--color-secondary);
  border-radius: 0 4px 4px 0;
}

.empty {
  margin: 0;
  font-size: 0.86rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}
</style>
