// Demande de confirmation avant une action irréversible (supprimer un élément,
// publier, annuler les modifications) : une fenêtre modale, ConfirmDialog, montée
// une fois par le layout. Résout à true si l'éditeur confirme.
export interface ConfirmRequest {
  title: string
  text: string
  confirm: string
  // Libellé du refus, « Annuler » par défaut.
  cancel?: string
}

// Côté navigateur seulement : jamais de demande pendant le rendu serveur.
const request = shallowRef<(ConfirmRequest & { resolve: (confirmed: boolean) => void }) | null>(null)

export function useConfirm() {
  function confirm(options: ConfirmRequest): Promise<boolean> {
    request.value?.resolve(false)
    return new Promise((resolve) => {
      request.value = { ...options, resolve }
    })
  }

  function answer(confirmed: boolean) {
    request.value?.resolve(confirmed)
    request.value = null
  }

  return { request, confirm, answer }
}
