<script setup lang="ts">
// Fenêtre de confirmation (useConfirm) : modale, le focus va sur « Annuler » ;
// Échap annule. À la fermeture, le navigateur rend le focus au bouton d'origine.
const { request, answer } = useConfirm()
const dialog = ref<HTMLDialogElement>()

watch(request, async (value) => {
  await nextTick()
  if (value && !dialog.value?.open) dialog.value?.showModal()
  if (!value && dialog.value?.open) dialog.value.close()
})
</script>

<template>
  <dialog
    ref="dialog"
    class="confirm"
    aria-labelledby="confirm-title"
    aria-describedby="confirm-text"
    @cancel.prevent="answer(false)"
  >
    <template v-if="request">
      <div class="confirm-body">
        <h2 id="confirm-title">
          {{ request.title }}
        </h2>
        <p id="confirm-text">
          {{ request.text }}
        </p>
      </div>
      <div class="confirm-actions">
        <AppButton
          compact
          variant="outline"
          @click="answer(false)"
        >
          {{ request.cancel ?? 'Annuler' }}
        </AppButton>
        <AppButton
          compact
          @click="answer(true)"
        >
          {{ request.confirm }}
        </AppButton>
      </div>
    </template>
  </dialog>
</template>

<style scoped>
.confirm {
  width: min(92vw, 460px);
  padding: 0;
  color: var(--color-text);
  background: var(--color-background);
  border: 0;
  border-radius: 14px;
  box-shadow: 0 30px 80px color-mix(in srgb, var(--color-text) 30%, transparent);
}

.confirm::backdrop { background: color-mix(in srgb, var(--color-secondary) 45%, transparent); }

.confirm-body { padding: 24px; }

h2 {
  margin: 0 0 8px;
  font-family: var(--font-text);
  font-size: 1.2rem;
  text-transform: none;
  color: var(--color-text);
}

p {
  margin: 0;
  color: color-mix(in srgb, var(--color-text) 85%, transparent);
}

.confirm-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  justify-content: flex-end;
  padding: 16px 24px;
  background: color-mix(in srgb, var(--color-neutral) 40%, var(--color-background));
  border-radius: 0 0 14px 14px;
}
</style>
