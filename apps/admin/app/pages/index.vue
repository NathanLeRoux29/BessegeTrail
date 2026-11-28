<script setup lang="ts">
// Tableau de bord, provisoire (#63).
useHead({ title: 'Tableau de bord · Back-office du Trail de Bessèges' })
const { user } = useUserSession()
</script>

<template>
  <div class="page">
    <h1>Tableau de bord</h1>
    <p v-if="user">
      Bonjour {{ user.name }}.
    </p>
  </div>
</template>

<style scoped>
.page { padding: 28px clamp(20px, 3vw, 40px); }

h1 {
  font-family: var(--font-text);
  font-size: 1.5rem;
  text-transform: none;
  color: var(--color-text);
}
</style>
