<script setup lang="ts">
// « Mon compte » (AUT-10) : prénom et mot de passe de l'éditeur connecté.
useHead({ title: 'Mon compte · Back-office du Trail de Bessèges' })

const { user, fetch: refreshSession } = useUserSession()
const name = ref(user.value?.name ?? '')
const nameMessage = ref('')
const nameError = ref('')
const passwordMessage = ref('')

async function saveName() {
  nameMessage.value = nameError.value = ''
  try {
    await $fetch('/api/me', { method: 'PUT', body: { name: name.value } })
    await refreshSession()
    nameMessage.value = 'Prénom enregistré.'
  }
  catch (failure) {
    nameError.value = (failure as { data?: { message?: string } }).data?.message ?? 'Enregistrement impossible.'
  }
}

function passwordChanged() {
  passwordMessage.value = 'Mot de passe modifié. Vos autres sessions ont été fermées.'
}
</script>

<template>
  <main class="account">
    <NuxtLink
      class="back"
      to="/"
    >
      ← Retour au back-office
    </NuxtLink>
    <h1>Mon compte</h1>
    <p class="lead">
      {{ user?.email }}
    </p>

    <section aria-labelledby="titre-prenom">
      <h2 id="titre-prenom">
        Prénom
      </h2>
      <div role="status">
        <p
          v-if="nameMessage"
          class="alert alert-ok"
        >
          {{ nameMessage }}
        </p>
      </div>
      <div role="alert">
        <p
          v-if="nameError"
          class="alert alert-danger"
        >
          {{ nameError }}
        </p>
      </div>
      <form
        novalidate
        @submit.prevent="saveName"
      >
        <div class="field">
          <label for="prenom">Prénom affiché dans le back-office</label>
          <input
            id="prenom"
            v-model="name"
            class="input"
            maxlength="60"
            autocomplete="given-name"
            required
          >
        </div>
        <AppButton
          variant="secondary"
          type="submit"
        >
          Enregistrer le prénom
        </AppButton>
      </form>
    </section>

    <section aria-labelledby="titre-mot-de-passe">
      <h2 id="titre-mot-de-passe">
        Mot de passe
      </h2>
      <div role="status">
        <p
          v-if="passwordMessage"
          class="alert alert-ok"
        >
          {{ passwordMessage }}
        </p>
      </div>
      <PasswordForm @changed="passwordChanged" />
    </section>
  </main>
</template>

<style scoped>
.account {
  width: min(100% - 2 * var(--gutter), 520px);
  margin: 0 auto;
  padding: 40px 0 64px;
}

.back {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  font-weight: 600;
  color: var(--color-secondary);
}

h1,
h2 {
  font-family: var(--font-text);
  text-transform: none;
  color: var(--color-text);
}

h1 {
  margin: 8px 0 4px;
  font-size: 1.6rem;
}

h2 {
  margin: 0 0 16px;
  font-size: 1.15rem;
}

.lead {
  margin: 0 0 32px;
  color: color-mix(in srgb, var(--color-text) 75%, var(--color-background));
}

section {
  margin-bottom: 24px;
  padding: 24px;
  background: var(--color-background);
  border: 1px solid var(--admin-border);
  border-radius: var(--radius);
}
</style>
