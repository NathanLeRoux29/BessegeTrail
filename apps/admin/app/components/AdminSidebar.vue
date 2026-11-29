<script setup lang="ts">
// Barre latérale du back-office (maquette tableau-de-bord.html) : tableau de bord,
// pages à modifier (pastille si modifications non publiées), éléments communs,
// et le compte de l'éditeur.
const route = useRoute()
const { user, clear } = useUserSession()
const siteUrl = useRuntimeConfig().public.siteUrl
const { data: pages } = await useFetch('/api/pages', { key: 'pages-status', default: () => [] })

const page = (id: string) => pages.value.find(candidate => candidate.id === id)
const races = computed(() => pages.value.filter(candidate => candidate.id.startsWith('epreuve-')))
const isCurrent = (path: string) => route.path === path ? 'page' : undefined

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/connexion')
}
</script>

<template>
  <aside class="sidebar">
    <NuxtLink
      class="sidebar-brand"
      to="/"
    >
      <strong>Trail de Bessèges</strong>
      <span>Back-office</span>
    </NuxtLink>

    <nav aria-label="Back-office">
      <ul>
        <li>
          <NuxtLink
            to="/"
            :aria-current="isCurrent('/')"
          >
            <AdminIcon name="dashboard" />Tableau de bord
          </NuxtLink>
        </li>
      </ul>

      <div class="nav-group">
        <span>Pages</span>
        <ul>
          <li
            v-for="id in ['accueil', 'infos-pratiques']"
            :key="id"
          >
            <NuxtLink
              :to="`/pages/${id}`"
              :aria-current="isCurrent(`/pages/${id}`)"
            >
              <AdminIcon :name="id === 'accueil' ? 'home' : 'info'" />{{ page(id)?.label }}<template v-if="page(id)?.hasDraft">
                <span
                  class="dot"
                  aria-hidden="true"
                /><span class="visually-hidden"> (modifications non publiées)</span>
              </template>
            </NuxtLink>
          </li>
          <li>
            <span class="nav-heading"><AdminIcon name="flag" />Épreuves</span>
            <ul class="sub-list">
              <li
                v-for="race in races"
                :key="race.id"
              >
                <NuxtLink
                  :to="`/pages/${race.id}`"
                  :aria-current="isCurrent(`/pages/${race.id}`)"
                >
                  {{ race.label }}<template v-if="race.hasDraft">
                    <span
                      class="dot"
                      aria-hidden="true"
                    /><span class="visually-hidden"> (modifications non publiées)</span>
                  </template>
                </NuxtLink>
              </li>
            </ul>
          </li>
          <li
            v-for="id in ['mentions-legales', 'confidentialite']"
            :key="id"
          >
            <NuxtLink
              :to="`/pages/${id}`"
              :aria-current="isCurrent(`/pages/${id}`)"
            >
              <AdminIcon name="doc" />{{ page(id)?.label }}<template v-if="page(id)?.hasDraft">
                <span
                  class="dot"
                  aria-hidden="true"
                /><span class="visually-hidden"> (modifications non publiées)</span>
              </template>
            </NuxtLink>
          </li>
        </ul>
      </div>

      <div class="nav-group">
        <span>Éléments communs</span>
        <ul>
          <li>
            <NuxtLink
              to="/pages/elements-communs"
              :aria-current="isCurrent('/pages/elements-communs')"
            >
              <AdminIcon name="layout" />{{ page('elements-communs')?.label }}<template v-if="page('elements-communs')?.hasDraft">
                <span
                  class="dot"
                  aria-hidden="true"
                /><span class="visually-hidden"> (modifications non publiées)</span>
              </template>
            </NuxtLink>
          </li>
        </ul>
      </div>
    </nav>

    <div class="sidebar-user">
      <p class="user-chip">
        <span
          class="avatar"
          aria-hidden="true"
        >{{ user?.name?.charAt(0) }}</span>
        <strong>{{ user?.name }}</strong>
      </p>
      <ul>
        <li>
          <NuxtLink
            to="/mon-compte"
            :aria-current="isCurrent('/mon-compte')"
          >
            <AdminIcon name="user" />Mon compte
          </NuxtLink>
        </li>
        <li v-if="siteUrl">
          <a
            :href="siteUrl"
            target="_blank"
            rel="noopener"
          ><AdminIcon name="globe" />Voir le site<span class="visually-hidden"> (nouvel onglet)</span></a>
        </li>
        <li>
          <button
            class="nav-link"
            type="button"
            @click="logout"
          >
            <AdminIcon name="logout" />Se déconnecter
          </button>
        </li>
      </ul>
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  height: 100vh;
  padding: 20px 14px;
  overflow-y: auto;
  color: var(--color-background);
  background: var(--color-secondary);
}

.sidebar-brand {
  display: grid;
  gap: 2px;
  padding: 4px 10px 20px;
  color: inherit;
  text-decoration: none;
}

.sidebar-brand strong {
  font-family: var(--font-title);
  font-size: 1.2rem;
  font-weight: 800;
  line-height: 1;
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.sidebar-brand span,
.nav-group > span {
  font-size: 0.75rem;
  color: color-mix(in srgb, var(--color-background) 75%, transparent);
}

.nav-group { margin-top: 18px; }

.nav-group > span {
  display: block;
  padding: 0 10px 6px;
  font-weight: 700;
  letter-spacing: 0.12em;
  text-transform: uppercase;
}

ul {
  display: grid;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}

a,
.nav-link,
.nav-heading {
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
  min-height: 40px;
  padding: 9px 10px;
  font: 500 0.92rem var(--font-text);
  color: var(--color-background);
  text-align: left;
  text-decoration: none;
  background: none;
  border: 0;
  border-radius: 8px;
}

a,
.nav-link { cursor: pointer; }

a:hover,
.nav-link:hover { background: color-mix(in srgb, var(--color-background) 8%, transparent); }

/* Lien de la page courante, dans la navigation (le nom du site, qui mène aussi
 * au tableau de bord, n'est pas mis en avant). */
nav a[aria-current='page'],
.sidebar-user a[aria-current='page'] {
  font-weight: 650;
  background: color-mix(in srgb, var(--color-background) 14%, transparent);
  box-shadow: inset 3px 0 0 var(--color-primary);
}

.sub-list { padding-left: 28px; }

.sub-list a {
  min-height: 32px;
  padding: 6px 10px;
  font-size: 0.87rem;
}

.dot {
  width: 8px;
  height: 8px;
  margin-left: auto;
  background: var(--color-primary);
  border-radius: 99px;
}

.sidebar-user {
  margin-top: auto;
  padding-top: 16px;
  border-top: 1px solid color-mix(in srgb, var(--color-background) 15%, transparent);
}

.user-chip {
  display: flex;
  gap: 10px;
  align-items: center;
  margin: 0;
  padding: 8px 10px;
  font-size: 0.9rem;
}

.avatar {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  font-weight: 800;
  color: var(--color-secondary);
  background: var(--color-primary);
  border-radius: 99px;
}
</style>
