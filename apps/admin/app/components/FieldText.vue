<script setup lang="ts">
// Champ texte d'une ligne du formulaire de l'éditeur.
defineProps<{ id: string, label: string }>()
const model = defineModel<string>({ required: true })
</script>

<template>
  <div class="field">
    <label :for="id">{{ label }}</label>
    <input
      :id="id"
      v-model="model"
      class="input"
      type="text"
    >
  </div>
</template>
