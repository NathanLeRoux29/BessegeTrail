<script setup lang="ts">
import { formatWhen } from '#bessege/content/status'

// Historique des versions publiées d'une page (CNT-14) ; une version restaurée
// devient le brouillon de la page (CNT-15), à vérifier puis publier.
const props = defineProps<{ page: string, unsaved: boolean }>()
const emit = defineEmits<{ restored: [] }>()

interface Version {
  id: number
  publishedAt: string
  publishedBy: string | null
  title: string
}

const dialog = ref<HTMLDialogElement>()
const versions = ref<Version[] | null>(null)
const { confirm } = useConfirm()
const { notify } = useToasts()

async function open() {
  versions.value = null
  dialog.value?.showModal()
  try {
    versions.value = await $fetch<Version[]>(`/api/pages/${props.page}/versions`)
  }
  catch {
    versions.value = []
    notify('L’historique n’a pas pu être chargé. Réessayez.', 'error')
  }
}

async function restore(version: Version) {
  const confirmed = await confirm({
    title: 'Restaurer cette version ?',
    text: `La version publiée ${formatWhen(version.publishedAt)} devient le brouillon de la page${props.unsaved ? ' et remplace vos saisies non enregistrées' : ''}. Vérifiez-la, puis publiez-la.`,
    confirm: 'Restaurer',
  })
  if (!confirmed) return
  try {
    await $fetch(`/api/pages/${props.page}/versions/${version.id}`, { method: 'POST' })
    dialog.value?.close()
    emit('restored')
    notify('Version restaurée en brouillon : vérifiez-la, puis publiez-la.')
  }
  catch {
    notify('La restauration a échoué. Réessayez.', 'error')
  }
}
</script>

<template>
  <button
    class="history-button"
    type="button"
    @click="open"
  >
    <AdminIcon name="history" />Historique
  </button>
  <dialog
    ref="dialog"
    class="history"
    aria-labelledby="history-title"
  >
    <div class="history-head">
      <h2 id="history-title">
        Versions publiées
      </h2>
      <button
        class="close"
        type="button"
        aria-label="Fermer l’historique"
        @click="dialog?.close()"
      >
        <AdminIcon name="close" />
      </button>
    </div>
    <p
      v-if="!versions"
      class="history-note"
    >
      Chargement…
    </p>
    <p
      v-else-if="!versions.length"
      class="history-note"
    >
      Aucune version publiée depuis le back-office pour le moment.
    </p>
    <ul
      v-else
      class="versions"
    >
      <li
        v-for="version in versions"
        :key="version.id"
      >
        <span class="version-text">
          <strong>{{ version.title || 'Version publiée' }}</strong>
          <span>Publiée {{ formatWhen(version.publishedAt) }}<template v-if="version.publishedBy"> par {{ version.publishedBy }}</template></span>
        </span>
        <AppButton
          compact
          variant="outline"
          @click="restore(version)"
        >
          Restaurer<span class="visually-hidden"> : {{ version.title }}, {{ formatWhen(version.publishedAt) }}</span>
        </AppButton>
      </li>
    </ul>
    <p class="history-note">
      Les 10 dernières versions publiées de la page sont gardées.
    </p>
  </dialog>
</template>

<style scoped>
.history-button {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  min-height: 44px;
  padding: 0 12px;
  font: 600 0.9rem var(--font-text);
  color: var(--color-text);
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: 8px;
}

.history-button :deep(.admin-icon) {
  width: 16px;
  height: 16px;
}

.history {
  width: min(92vw, 560px);
  padding: 0;
  color: var(--color-text);
  background: var(--color-background);
  border: 0;
  border-radius: 14px;
  box-shadow: 0 30px 80px color-mix(in srgb, var(--color-text) 30%, transparent);
}

.history::backdrop { background: color-mix(in srgb, var(--color-secondary) 45%, transparent); }

.history-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 12px 12px 24px;
  border-bottom: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
}

h2 {
  margin: 0;
  font-family: var(--font-text);
  font-size: 1.2rem;
  text-transform: none;
  color: var(--color-text);
}

.close {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  color: var(--color-text);
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: 8px;
}

.versions {
  max-height: 60vh;
  margin: 0;
  padding: 0;
  overflow: auto;
  list-style: none;
}

.versions li {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 12px 24px;
  border-bottom: 1px solid color-mix(in srgb, var(--color-text) 8%, transparent);
}

.version-text {
  display: grid;
  flex: 1;
  gap: 2px;
}

.version-text span {
  font-size: 0.82rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

.history-note {
  margin: 0;
  padding: 14px 24px;
  font-size: 0.84rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}
</style>
