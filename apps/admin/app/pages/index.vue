<script setup lang="ts">
// Tableau de bord (spec 07) : la page affichée après la connexion (DSH-01).
useHead({ title: 'Tableau de bord · Back-office du Trail de Bessèges' })

interface Indicator {
  tone: 'ok' | 'warn' | 'danger'
  label: string
  detail: string
}

const { user } = useUserSession()
// Le nom du compte est le prénom affiché (Mon compte).
const firstName = computed(() => user.value?.name ?? '')
const siteUrl = useRuntimeConfig().public.siteUrl

// Chargés dans le navigateur : la page s'affiche sans attendre la santé du site
// (jusqu'à 5 secondes, DSH-02).
const { data: status, refresh: refreshStatus } = useFetch<{ start: string, backup: Indicator, version: Indicator, disk: Indicator }>('/api/dashboard', { server: false, lazy: true })
const { data: site, pending: checking, refresh: refreshSite } = useFetch<Indicator>('/api/dashboard/site', { server: false, lazy: true })
const { data: todo } = useFetch<{ items: { page: string, label: string, detail: string }[], tiles: { id: string, label: string, kind: string, state: 'Publié' | 'Brouillon' | 'Masquée' }[] }>('/api/dashboard/todo')
const stateTone = { Publié: 'ok', Brouillon: 'warn', Masquée: 'muted' } as const

const indicators = computed(() => [
  { key: 'site', icon: 'globe', ...(checking.value || !site.value ? { tone: 'muted', label: 'Vérification…', detail: 'Site public' } : site.value) },
  { key: 'backup', icon: 'database', ...(status.value?.backup ?? { tone: 'muted', label: 'Sauvegarde', detail: '…' }) },
  { key: 'version', icon: 'tag', ...(status.value?.version ?? { tone: 'muted', label: 'Version', detail: '…' }) },
  { key: 'disk', icon: 'layout', ...(status.value?.disk ?? { tone: 'muted', label: 'Espace disque', detail: '…' }) },
] as const)

function check() {
  refreshSite()
  refreshStatus()
}
</script>

<template>
  <div class="page">
    <header class="page-head">
      <div>
        <h1>Bonjour {{ firstName }}</h1>
        <p class="muted">
          {{ status?.start ?? 'Chargement…' }}
        </p>
      </div>
      <a
        v-if="siteUrl"
        class="site-link"
        :href="siteUrl"
        target="_blank"
        rel="noopener"
      ><AdminIcon name="external" />Voir le site<span class="visually-hidden"> (nouvel onglet)</span></a>
    </header>

    <section aria-labelledby="etat-du-site">
      <div class="section-head">
        <h2 id="etat-du-site">
          État du site
        </h2>
        <AppButton
          compact
          variant="outline"
          :disabled="checking"
          @click="check"
        >
          Vérifier maintenant
        </AppButton>
      </div>
      <ul
        class="status-row"
        aria-live="polite"
      >
        <li
          v-for="indicator in indicators"
          :key="indicator.key"
          class="card status-item"
          :data-indicator="indicator.key"
        >
          <span
            :class="['status-icon', `status-icon--${indicator.tone}`]"
            aria-hidden="true"
          ><AdminIcon :name="indicator.icon" /></span>
          <span class="status-text">
            <strong>{{ indicator.label }}</strong>
            <span>{{ indicator.detail }}</span>
          </span>
        </li>
      </ul>
    </section>

    <!-- DSH-11 à DSH-13 : ce qui reste à publier ou à compléter. -->
    <section
      class="card"
      aria-labelledby="a-faire"
    >
      <div class="card-head">
        <h2 id="a-faire">
          À faire<span
            v-if="todo?.items.length"
            class="count"
          ><span class="visually-hidden"> : </span>{{ todo.items.length }}</span>
        </h2>
      </div>
      <ul
        v-if="todo?.items.length"
        class="todo"
      >
        <li
          v-for="item in todo.items"
          :key="item.label"
        >
          <span
            class="todo-icon"
            aria-hidden="true"
          ><AdminIcon name="alert" /></span>
          <span class="todo-text">
            <strong>{{ item.label }}</strong>
            <span>{{ item.detail }}</span>
          </span>
          <NuxtLink
            class="open"
            :to="`/pages/${item.page}`"
          >
            Ouvrir<span class="visually-hidden"> : {{ item.label }}</span>
          </NuxtLink>
        </li>
      </ul>
      <p
        v-else-if="todo"
        class="all-good"
      >
        Rien à faire, tout est publié ✔
      </p>
    </section>

    <!-- DSH-14 : une tuile par page, avec son état. -->
    <section
      class="card"
      aria-labelledby="modifier-une-page"
    >
      <div class="card-head">
        <h2 id="modifier-une-page">
          Modifier une page
        </h2>
      </div>
      <ul class="tiles">
        <li
          v-for="tile in todo?.tiles"
          :key="tile.id"
        >
          <NuxtLink
            class="tile"
            :to="`/pages/${tile.id}`"
          >
            <span class="tile-kind">{{ tile.kind }}</span>
            <strong>{{ tile.label }}</strong>
            <span :class="['badge', `badge--${stateTone[tile.state]}`]">{{ tile.state }}</span>
          </NuxtLink>
        </li>
      </ul>
    </section>

    <DashboardStats />
  </div>
</template>

<style scoped>
.page {
  max-width: 1280px;
  padding: 28px clamp(20px, 3vw, 40px) 48px;
}

.page-head {
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-end;
  justify-content: space-between;
  margin-bottom: 28px;
}

h1,
h2 {
  margin: 0;
  font-family: var(--font-text);
  line-height: 1.25;
  text-transform: none;
  color: var(--color-text);
}

h1 { font-size: 1.5rem; }

h2 { font-size: 1.05rem; }

.muted {
  margin: 4px 0 0;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

.site-link {
  display: inline-flex;
  gap: 8px;
  align-items: center;
  min-height: 44px;
  padding: 0 16px;
  font-weight: 600;
  color: var(--color-text);
  text-decoration: none;
  background: var(--color-background);
  border: 1px solid var(--admin-border);
  border-radius: 8px;
}

.section-head {
  display: flex;
  gap: 12px;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 12px;
}

.status-row {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 14px;
  margin: 0 0 28px;
  padding: 0;
  list-style: none;
}

.card {
  background: var(--color-background);
  border: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
  border-radius: var(--radius);
  box-shadow: 0 1px 2px color-mix(in srgb, var(--color-secondary) 6%, transparent), 0 4px 16px color-mix(in srgb, var(--color-secondary) 6%, transparent);
}

.status-item {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 16px;
}

.status-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
}

.status-icon :deep(.admin-icon) {
  width: 20px;
  height: 20px;
}

.status-icon--ok {
  color: var(--color-ok);
  background: var(--color-ok-bg);
}

.status-icon--warn {
  color: var(--color-warn);
  background: var(--color-warn-bg);
}

.status-icon--danger {
  color: var(--color-danger);
  background: var(--color-danger-bg);
}

.status-icon--muted {
  color: color-mix(in srgb, var(--color-text) 70%, transparent);
  background: color-mix(in srgb, var(--color-neutral) 60%, var(--color-background));
}

.status-text {
  display: grid;
  gap: 2px;
}

.status-text strong { font-size: 0.95rem; }

.status-text span {
  font-size: 0.82rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}
.card + .card,
.status-row + .card { margin-top: 0; }

section.card { margin-bottom: 20px; }

.card-head {
  padding: 16px 20px;
  border-bottom: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
}

.count {
  margin-left: 8px;
  padding: 1px 8px;
  font-size: 0.75rem;
  font-weight: 700;
  color: var(--color-warn);
  background: var(--color-warn-bg);
  border-radius: 99px;
}

.todo {
  margin: 0;
  padding: 0;
  list-style: none;
}

.todo li {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px 20px;
}

.todo li + li { border-top: 1px solid color-mix(in srgb, var(--color-text) 8%, transparent); }

.todo-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 36px;
  height: 36px;
  color: var(--color-warn);
  background: var(--color-warn-bg);
  border-radius: 10px;
}

.todo-icon :deep(.admin-icon) {
  width: 18px;
  height: 18px;
}

.todo-text {
  display: grid;
  flex: 1;
  gap: 2px;
}

.todo-text strong { font-size: 0.95rem; }

.todo-text span {
  font-size: 0.82rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

.open {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 0 14px;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--color-text);
  text-decoration: none;
  border: 1px solid var(--admin-border);
  border-radius: 8px;
}

.all-good {
  margin: 0;
  padding: 16px 20px;
  font-weight: 600;
  color: var(--color-ok);
}

.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 20px;
  list-style: none;
}

.tile {
  display: grid;
  gap: 6px;
  align-content: start;
  height: 100%;
  padding: 14px;
  color: var(--color-text);
  text-decoration: none;
  border: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
  border-radius: 8px;
}

.tile:hover { border-color: var(--color-secondary); }

.tile-kind {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.1em;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
  text-transform: uppercase;
}

.badge {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  justify-self: start;
  padding: 3px 10px;
  font-size: 0.78rem;
  font-weight: 650;
  border-radius: 99px;
}

.badge::before {
  width: 7px;
  height: 7px;
  content: '';
  background: currentColor;
  border-radius: 99px;
}

.badge--ok {
  color: var(--color-ok);
  background: var(--color-ok-bg);
}

.badge--warn {
  color: var(--color-warn);
  background: var(--color-warn-bg);
}

.badge--muted {
  color: color-mix(in srgb, var(--color-text) 85%, transparent);
  background: color-mix(in srgb, var(--color-neutral) 70%, var(--color-background));
}
</style>
