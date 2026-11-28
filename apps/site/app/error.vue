<script setup lang="ts">
import type { NuxtError } from '#app'

// Page d'erreur du site. 404 (SOC-09) : aux couleurs du site, header et footer
// compris, avec un lien vers l'accueil. Autre erreur (contenu indisponible…) :
// page sobre, sans le layout qui a lui-même besoin du contenu.
const props = defineProps<{ error: NuxtError }>()

const notFound = computed(() => props.error.statusCode === 404)
useHead({ title: notFound.value ? 'Page introuvable' : 'Site momentanément indisponible' })
</script>

<template>
  <NuxtLayout v-if="notFound">
    <section class="error-page">
      <h1>Page introuvable</h1>
      <p>Cette page n’existe pas ou n’est plus en ligne.</p>
      <!-- Lien classique : un rechargement sort proprement de la page d'erreur. -->
      <AppButton
        variant="secondary"
        to="/"
        external
      >
        Retour à l’accueil
      </AppButton>
    </section>
  </NuxtLayout>
  <main
    v-else
    class="error-page"
  >
    <h1>Site momentanément indisponible</h1>
    <p>Merci de réessayer dans quelques minutes.</p>
  </main>
</template>

<style scoped>
.error-page {
  display: grid;
  gap: 20px;
  justify-items: start;
  max-width: 1200px;
  margin: 0 auto;
  padding: clamp(64px, 12vw, 140px) var(--gutter);
}

h1 {
  margin: 0;
  font-size: clamp(2.6rem, 7vw, 4.5rem);
}

p {
  margin: 0;
  font-size: 1.15rem;
}
</style>
