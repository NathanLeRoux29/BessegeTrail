import { sectionForms, sectionPaths } from '#bessege/content/forms'
import type { EditorPage, EditorSection } from '#bessege/content/pages'
import { pageStatus, type BlockState } from '#bessege/content/status'
import { blockIssues } from '#bessege/content/validation'

// État d'édition d'une page (spec 06) : blocs lus sur le serveur, copie de
// travail modifiée par le formulaire, erreurs (EDI-11), état (EDI-17), et les
// actions enregistrer (EDI-18), publier (EDI-19) et annuler (EDI-20).

interface LoadedBlock extends BlockState {
  published: unknown
  revision: number
}

type Block = Record<string, unknown>

const clone = (value: unknown) => JSON.parse(JSON.stringify(value)) as Block

export async function useEditorPage(page: EditorPage) {
  const requestFetch = useRequestFetch()
  const load = () => Promise.all(page.keys.map(key => requestFetch<LoadedBlock>(`/api/blocks/${key}`)))
  const { data } = await useAsyncData(`editor-${page.id}`, load)
  if (!data.value) throw createError({ statusCode: 503, statusMessage: 'Contenu indisponible', fatal: true })
  const blocks = ref(data.value)

  // Copie de travail : le brouillon, ou à défaut la version publiée. `saved`
  // garde la version enregistrée de chaque bloc, pour repérer les saisies non
  // enregistrées.
  const working = reactive<Record<string, Block>>({})
  const saved: Record<string, string> = {}
  const savedVersion = ref(0)
  function reset() {
    page.keys.forEach((key, index) => {
      const block = blocks.value[index]!
      working[key] = clone(block.draft ?? block.published)
      saved[key] = JSON.stringify(working[key])
    })
    savedVersion.value++
  }
  reset()

  const changedKeys = computed(() => {
    void savedVersion.value
    return page.keys.filter(key => JSON.stringify(working[key]) !== saved[key])
  })
  const unsaved = computed(() => changedKeys.value.length > 0)
  const hasDraft = computed(() => blocks.value.some(block => block.draft !== null))
  const status = computed(() => pageStatus(blocks.value, unsaved.value))

  const issues = computed(() => Object.fromEntries(page.keys.map(key => [key, blockIssues(key, working[key])])))
  const errorCount = computed(() => Object.values(issues.value).flat().length)
  function sectionErrors(section: EditorSection) {
    const paths = sectionPaths(sectionForms[section.id] ?? [])
    return issues.value[section.block]!.filter(issue => paths.some(path => issue.path === path || issue.path.startsWith(`${path}.`))).length
  }

  const busy = ref(false)
  const { notify } = useToasts()

  // Relit les blocs après une action, puis la copie de travail : celle du
  // serveur fait foi (texte assaini, révisions à jour).
  async function refresh() {
    blocks.value = await Promise.all(page.keys.map(key => $fetch<LoadedBlock>(`/api/blocks/${key}`)))
    reset()
    await refreshNuxtData('pages-status')
  }

  // EDI-22 : un message de succès ou d'erreur après chaque action. Une erreur
  // prévue par le serveur (conflit, contenu refusé) donne son propre message.
  async function run(action: () => Promise<unknown>, success: string, failure: string): Promise<boolean> {
    busy.value = true
    try {
      await action()
      await refresh()
      notify(success)
      return true
    }
    catch (error) {
      const { statusCode, data } = error as { statusCode?: number, data?: { message?: string } }
      notify(statusCode && statusCode < 500 && data?.message ? data.message : failure, 'error')
      return false
    }
    finally {
      busy.value = false
    }
  }

  // EDI-18 : enregistre le brouillon des blocs modifiés, avec la révision lue
  // (CNT-13 : refusé si un autre éditeur a enregistré entre-temps).
  async function saveChanges() {
    for (const key of changedKeys.value) {
      const revision = blocks.value[page.keys.indexOf(key as never)]!.revision
      await $fetch(`/api/blocks/${key}`, { method: 'PUT', body: { revision, content: clone(working[key]) } })
    }
  }

  function save() {
    return run(saveChanges, 'Brouillon enregistré. Il n’est pas encore visible sur le site.', 'L’enregistrement a échoué. Réessayez.')
  }

  // EDI-19 : enregistre les saisies en cours, puis publie la page entière.
  function publish() {
    return run(async () => {
      await saveChanges()
      await $fetch(`/api/pages/${page.id}/publish`, { method: 'POST' })
    }, 'Page publiée : les modifications sont en ligne.', 'La publication a échoué. Réessayez.')
  }

  // EDI-20 : supprime les brouillons de la page ; la version en ligne revient.
  function cancel() {
    return run(async () => {
      if (hasDraft.value) await $fetch(`/api/pages/${page.id}/drafts`, { method: 'DELETE' })
    }, 'Modifications annulées : la version en ligne est rétablie.', 'L’annulation a échoué. Réessayez.')
  }

  // Contenu changé ailleurs (version restaurée, CNT-15) : relecture.
  async function reload() {
    await refresh()
  }

  return { working, issues, errorCount, sectionErrors, unsaved, hasDraft, status, busy, save, publish, cancel, reload }
}
