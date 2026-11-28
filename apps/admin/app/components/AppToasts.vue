<script setup lang="ts">
// Zone des messages (EDI-22), en bas à droite : les succès dans une région
// « status » (annoncés sans interrompre), les erreurs en « alert ».
const { toasts, dismiss } = useToasts()
const successes = computed(() => toasts.value.filter(toast => toast.kind === 'success'))
const errors = computed(() => toasts.value.filter(toast => toast.kind === 'error'))
</script>

<template>
  <section
    class="toasts"
    aria-label="Messages"
  >
    <div role="status">
      <p
        v-for="toast in successes"
        :key="toast.id"
        class="toast"
      >
        <AdminIcon name="check" /><span>{{ toast.text }}</span>
        <button
          type="button"
          aria-label="Fermer le message"
          @click="dismiss(toast.id)"
        >
          <AdminIcon name="close" />
        </button>
      </p>
    </div>
    <p
      v-for="toast in errors"
      :key="toast.id"
      class="toast toast--error"
      role="alert"
    >
      <AdminIcon name="alert" /><span>{{ toast.text }}</span>
      <button
        type="button"
        aria-label="Fermer le message"
        @click="dismiss(toast.id)"
      >
        <AdminIcon name="close" />
      </button>
    </p>
  </section>
</template>

<style scoped>
.toasts {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 200;
  display: grid;
  gap: 10px;
  justify-items: end;
}

.toasts > div {
  display: grid;
  gap: 10px;
}

.toast {
  display: flex;
  gap: 10px;
  align-items: center;
  max-width: 440px;
  margin: 0;
  padding: 6px 6px 6px 16px;
  font-weight: 500;
  color: var(--color-background);
  background: var(--color-secondary);
  border-radius: 10px;
  box-shadow: 0 10px 30px color-mix(in srgb, var(--color-text) 20%, transparent);
}

.toast--error { background: var(--color-danger); }

.toast span { flex: 1; }

.toast button {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  color: inherit;
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: 8px;
}

.toast button:hover { background: color-mix(in srgb, var(--color-background) 15%, transparent); }

@media (prefers-reduced-motion: no-preference) {
  .toast { animation: toast-in 0.25s ease; }
}

@keyframes toast-in {
  from { transform: translateY(8px); }
}
</style>
