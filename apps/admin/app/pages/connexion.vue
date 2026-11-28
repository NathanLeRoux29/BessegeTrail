<script setup lang="ts">
definePageMeta({ layout: false })
// Connexion d'un éditeur (AUT-05, AUT-06). Message d'échec identique que l'e-mail
// existe ou non ; après 5 échecs, le serveur bloque 15 minutes.
useHead({ title: 'Connexion · Back-office du Trail de Bessèges' })

const email = ref('')
const password = ref('')
const showPassword = ref(false)
const error = ref('')
const pending = ref(false)
const { fetch: refreshSession } = useUserSession()

async function login() {
  error.value = ''
  if (!email.value.trim() || !password.value) {
    error.value = 'Renseignez votre adresse e-mail et votre mot de passe.'
    return
  }
  pending.value = true
  try {
    const { mustChangePassword } = await $fetch('/api/auth/login', { method: 'POST', body: { email: email.value, password: password.value } })
    await refreshSession()
    await navigateTo(mustChangePassword ? '/mot-de-passe' : '/')
  }
  catch (failure) {
    const data = (failure as { data?: { message?: string } }).data
    error.value = data?.message ?? 'Connexion impossible. Réessayez dans un instant.'
  }
  finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="login">
    <div
      class="login-visual"
      aria-hidden="true"
    >
      <div>
        <p class="login-visual__title">
          Trail de Bessèges
        </p>
        <p>Espace de gestion du site, réservé aux organisateurs.</p>
      </div>
    </div>
    <main class="login-form-wrap">
      <div class="login-card">
        <h1>Connexion</h1>
        <p class="lead">
          Connectez-vous pour modifier le site du Trail de Bessèges.
        </p>
        <div role="alert">
          <div
            v-if="error"
            class="alert alert-danger"
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
            ><path d="M12 3 2 20h20L12 3ZM12 10v4M12 17v.5" /></svg>
            <span>{{ error }}</span>
          </div>
        </div>
        <form
          novalidate
          @submit.prevent="login"
        >
          <div class="field">
            <label for="email">Adresse e-mail</label>
            <input
              id="email"
              v-model="email"
              class="input"
              type="email"
              autocomplete="username"
              required
            >
          </div>
          <div class="field">
            <label for="password">Mot de passe</label>
            <div class="password-wrap">
              <input
                id="password"
                v-model="password"
                class="input"
                :type="showPassword ? 'text' : 'password'"
                autocomplete="current-password"
                required
              >
              <button
                class="toggle-password"
                type="button"
                :aria-pressed="showPassword"
                @click="showPassword = !showPassword"
              >
                {{ showPassword ? 'Masquer' : 'Afficher' }}
              </button>
            </div>
          </div>
          <AppButton
            variant="secondary"
            type="submit"
            class="submit"
            :disabled="pending"
          >
            Se connecter
          </AppButton>
        </form>
        <p class="help">
          Mot de passe oublié ou pas encore de compte ? Contactez le responsable technique du site, qui vous enverra un mot de passe temporaire.
        </p>
      </div>
    </main>
  </div>
</template>

<style scoped>
.login {
  display: grid;
  grid-template-columns: 1fr 1fr;
  min-height: 100vh;
}

.login-visual {
  position: relative;
  background: var(--color-secondary);
}

.login-visual div {
  position: absolute;
  right: 48px;
  bottom: 48px;
  left: 48px;
  color: var(--color-background);
}

.login-visual p { margin: 12px 0 0; font-size: 1.05rem; }

.login-visual__title {
  font-family: var(--font-title);
  font-size: 3.4rem !important;
  font-weight: 800;
  line-height: 0.95;
  text-transform: uppercase;
}

.login-form-wrap {
  display: grid;
  place-items: center;
  padding: 32px 20px;
}

.login-card { width: min(100%, 400px); }

h1 {
  margin: 0 0 6px;
  font-family: var(--font-text);
  font-size: 1.6rem;
  font-weight: 700;
  text-transform: none;
  color: var(--color-text);
}

.lead,
.help {
  margin: 0 0 28px;
  color: color-mix(in srgb, var(--color-text) 75%, var(--color-background));
}

.help {
  margin: 24px 0 0;
  font-size: 0.85rem;
}

.password-wrap { position: relative; }

.password-wrap .input { padding-right: 96px; }

.toggle-password {
  position: absolute;
  top: 50%;
  right: 4px;
  min-width: 44px;
  min-height: 36px;
  padding: 4px 10px;
  font: 600 0.82rem var(--font-text);
  color: var(--color-text);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
  transform: translateY(-50%);
}

.submit {
  width: 100%;
  margin-top: 8px;
}

@media (max-width: 860px) {
  .login { grid-template-columns: 1fr; }

  .login-visual { display: none; }
}
</style>
