<script setup lang="ts">
import { umamiScript } from '#bessege/content/stats'

// SOC-26 : statistiques de visite sans cookie, en production seulement.
const { umamiHost, umamiWebsiteId } = useRuntimeConfig().public
const stats = umamiScript(umamiHost, umamiWebsiteId)
if (stats) useHead({ script: [stats] })
</script>

<template>
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
