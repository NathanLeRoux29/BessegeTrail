<script setup lang="ts">
definePageMeta({ layout: false })
// AUT-03 : première connexion avec un mot de passe temporaire, à remplacer avant
// d'accéder au back-office.
useHead({ title: 'Votre mot de passe · Back-office du Trail de Bessèges' })

const { user, fetch: refreshSession, clear } = useUserSession()

async function done() {
  await refreshSession()
  await navigateTo('/')
}

async function logout() {
  await $fetch('/api/auth/logout', { method: 'POST' })
  await clear()
  await navigateTo('/connexion')
}
</script>

<template>
  <main class="first-password">
    <h1>Choisissez votre mot de passe</h1>
    <p class="lead">
      Bonjour {{ user?.name }}. Vous vous êtes connecté avec un mot de passe temporaire : remplacez-le par un mot de passe à vous.
    </p>
    <PasswordForm @changed="done" />
    <AppButton
      class="logout"
      variant="outline"
      @click="logout"
    >
      Se déconnecter
    </AppButton>
  </main>
</template>

<style scoped>
.first-password {
  width: min(100% - 2 * var(--gutter), 420px);
  margin: 0 auto;
  padding: clamp(48px, 10vh, 96px) 0;
}

h1 {
  margin: 0 0 6px;
  font-family: var(--font-text);
  font-size: 1.6rem;
  font-weight: 700;
  text-transform: none;
  color: var(--color-text);
}

.lead {
  margin: 0 0 28px;
  color: color-mix(in srgb, var(--color-text) 75%, var(--color-background));
}

.logout { margin-top: 32px; }
</style>
