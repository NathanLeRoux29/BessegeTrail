<script setup lang="ts">
// Changement de mot de passe (AUT-03, AUT-10) : l'ancien est exigé, le nouveau
// fait 12 caractères au moins et doit être saisi deux fois.
const emit = defineEmits<{ changed: [] }>()

const currentPassword = ref('')
const newPassword = ref('')
const confirmation = ref('')
const error = ref('')
const pending = ref(false)
const ids = { current: useId(), next: useId(), confirm: useId() }

async function submit() {
  error.value = ''
  if (newPassword.value.length < 12) {
    error.value = 'Le nouveau mot de passe doit faire au moins 12 caractères.'
    return
  }
  if (newPassword.value !== confirmation.value) {
    error.value = 'Les deux saisies du nouveau mot de passe sont différentes.'
    return
  }
  pending.value = true
  try {
    await $fetch('/api/me/password', { method: 'POST', body: { currentPassword: currentPassword.value, newPassword: newPassword.value } })
    currentPassword.value = newPassword.value = confirmation.value = ''
    emit('changed')
  }
  catch (failure) {
    error.value = (failure as { data?: { message?: string } }).data?.message ?? 'Modification impossible. Réessayez dans un instant.'
  }
  finally {
    pending.value = false
  }
}
</script>

<template>
  <form
    novalidate
    @submit.prevent="submit"
  >
    <div role="alert">
      <p
        v-if="error"
        class="alert alert-danger"
      >
        {{ error }}
      </p>
    </div>
    <div class="field">
      <label :for="ids.current">Mot de passe actuel</label>
      <input
        :id="ids.current"
        v-model="currentPassword"
        class="input"
        type="password"
        autocomplete="current-password"
        required
      >
    </div>
    <div class="field">
      <label :for="ids.next">Nouveau mot de passe</label>
      <input
        :id="ids.next"
        v-model="newPassword"
        class="input"
        type="password"
        autocomplete="new-password"
        minlength="12"
        required
        :aria-describedby="`${ids.next}-aide`"
      >
      <p
        :id="`${ids.next}-aide`"
        class="help"
      >
        12 caractères au moins. Une phrase facile à retenir fait un bon mot de passe.
      </p>
    </div>
    <div class="field">
      <label :for="ids.confirm">Confirmer le nouveau mot de passe</label>
      <input
        :id="ids.confirm"
        v-model="confirmation"
        class="input"
        type="password"
        autocomplete="new-password"
        required
      >
    </div>
    <AppButton
      variant="secondary"
      type="submit"
      :disabled="pending"
    >
      Enregistrer le mot de passe
    </AppButton>
  </form>
</template>

<style scoped>
.help {
  margin: 0;
  font-size: 0.82rem;
  color: color-mix(in srgb, var(--color-text) 75%, var(--color-background));
}
</style>
