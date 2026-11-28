<script setup lang="ts">
// Accueil provisoire du back-office, en attendant le tableau de bord (#63) et la
// protection des pages (#41).
const { user, clear } = useUserSession()

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/connexion')
}
</script>

<template>
  <main class="home">
    <h1>Back-office du Trail de Bessèges</h1>
    <p v-if="user">
      Bonjour {{ user.name }}.
    </p>
    <NuxtLink to="/mon-compte">
      Mon compte
    </NuxtLink>
    <AppButton
      variant="outline"
      @click="logout"
    >
      Se déconnecter
    </AppButton>
  </main>
</template>

<style scoped>
.home {
  display: grid;
  gap: 16px;
  justify-items: start;
  max-width: 960px;
  margin: 0 auto;
  padding: 48px var(--gutter);
}

h1 {
  font-family: var(--font-text);
  font-size: 1.6rem;
  text-transform: none;
}
</style>
