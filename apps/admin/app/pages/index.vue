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
const { data: status, refresh: refreshStatus } = useFetch<{ start: string, backup: Indicator, version: Indicator }>('/api/dashboard', { server: false, lazy: true })
const { data: site, pending: checking, refresh: refreshSite } = useFetch<Indicator>('/api/dashboard/site', { server: false, lazy: true })

const indicators = computed(() => [
  { key: 'site', icon: 'globe', ...(checking.value || !site.value ? { tone: 'muted', label: 'Vérification…', detail: 'Site public' } : site.value) },
  { key: 'backup', icon: 'database', ...(status.value?.backup ?? { tone: 'muted', label: 'Sauvegarde', detail: '…' }) },
  { key: 'version', icon: 'tag', ...(status.value?.version ?? { tone: 'muted', label: 'Version', detail: '…' }) },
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
</style>
