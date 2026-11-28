// Messages après une action de l'éditeur (EDI-22) : succès ou erreur, affichés
// par AppToasts (layout) et lus par les lecteurs d'écran. Un succès s'efface
// seul ; une erreur reste plus longtemps, et chaque message peut être fermé.
export interface Toast {
  id: number
  kind: 'success' | 'error'
  text: string
}

// Côté navigateur seulement : jamais de message pendant le rendu serveur.
const toasts = ref<Toast[]>([])
let nextId = 0

export function useToasts() {
  function dismiss(id: number) {
    toasts.value = toasts.value.filter(toast => toast.id !== id)
  }

  function notify(text: string, kind: Toast['kind'] = 'success') {
    const id = nextId++
    toasts.value = [...toasts.value, { id, kind, text }]
    setTimeout(() => dismiss(id), kind === 'success' ? 6000 : 15000)
  }

  return { toasts, notify, dismiss }
}
