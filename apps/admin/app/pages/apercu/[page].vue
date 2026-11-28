<script setup lang="ts">
import type { PublishedContent } from '#bessege/content/blocks'
import { editorPages } from '#bessege/content/pages'
import { previewContent } from '#bessege/content/preview'
import { editorMessage, previewMessage } from '~/utils/preview'

// Aperçu d'une page, affiché dans l'iframe de l'éditeur (EDI-04) : les mêmes
// composants que le site, avec le contenu publié, où l'éditeur envoie la copie
// de travail de sa page à chaque saisie (EDI-05).
definePageMeta({ layout: false })

const id = String(useRoute().params.page)
if (!editorPages.some(page => page.id === id)) throw createError({ statusCode: 404, statusMessage: 'Page inconnue', fatal: true })
useHead({ title: 'Aperçu · Back-office du Trail de Bessèges', bodyAttrs: { class: 'site-preview' } })

const { data } = await useFetch<PublishedContent>('/api/content', { key: 'preview-content' })
if (!data.value) throw createError({ statusCode: 503, statusMessage: 'Contenu indisponible', fatal: true })
const content = shallowRef(data.value)

function onMessage(event: MessageEvent) {
  if (event.origin !== location.origin || event.source !== window.parent || event.data?.source !== editorMessage) return
  content.value = previewContent(content.value, event.data.content)
}

// EDI-09 : aucun lien ne navigue, l'éditeur reste sur sa page.
function blockLinks(event: Event) {
  if (event.target instanceof Element && event.target.closest('a')) event.preventDefault()
}

onMounted(() => {
  window.addEventListener('message', onMessage)
  document.addEventListener('click', blockLinks, true)
  window.parent.postMessage({ source: previewMessage, type: 'ready' }, location.origin)
})
onBeforeUnmount(() => {
  window.removeEventListener('message', onMessage)
  document.removeEventListener('click', blockLinks, true)
})
</script>

<template>
  <PagePreview
    :page="id"
    :content="content"
  />
</template>
