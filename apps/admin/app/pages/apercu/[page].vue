<script setup lang="ts">
import type { PublishedContent } from '#bessege/content/blocks'
import { editorPages, pageSections } from '#bessege/content/pages'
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

// EDI-07 : section dépliée dans l'éditeur, encadrée par-dessus la page (les
// composants du site restent intacts).
const target = ref<{ selector: string, label: string } | null>(null)
const box = ref<{ top: number, left: number, width: number, height: number } | null>(null)

function measure() {
  const element = target.value && document.querySelector(target.value.selector)
  if (!element) {
    box.value = null
    return
  }
  const rect = element.getBoundingClientRect()
  box.value = { top: rect.top + window.scrollY, left: rect.left + window.scrollX, width: rect.width, height: rect.height }
}

// Défilement de la fenêtre de l'aperçu seulement : scrollIntoView ferait aussi
// défiler l'éditeur. Le header du site reste collé en haut : on le décale.
function scrollToTarget(smooth = true) {
  if (!box.value) return
  const header = document.querySelector('.site-header')
  const offset = target.value?.selector === '.site-header' ? box.value.top : (header?.getBoundingClientRect().height ?? 0)
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  window.scrollTo({ top: Math.max(0, box.value.top - offset), behavior: smooth && !reduced ? 'smooth' : 'auto' })
}

// Passage d'ordinateur à mobile (EDI-06) : la page se réorganise, l'aperçu revient
// sur la section en cours.
function onResize() {
  measure()
  scrollToTarget(false)
}

async function onMessage(event: MessageEvent) {
  if (event.origin !== location.origin || event.source !== window.parent || event.data?.source !== editorMessage) return
  if (event.data.type === 'content') content.value = previewContent(content.value, event.data.content)
  if (event.data.type === 'focus') target.value = event.data.target
  await nextTick()
  measure()
  if (event.data.type === 'focus' && event.data.scroll) scrollToTarget()
}

// EDI-09 : aucun lien ne navigue, l'éditeur reste sur sa page. EDI-08 : un clic
// sur une section demande à l'éditeur de déplier son formulaire.
const sections = pageSections(id)!
function onClick(event: Event) {
  if (!(event.target instanceof Element)) return
  if (event.target.closest('a')) event.preventDefault()
  const element = event.target
  const section = sections.find(candidate => element.closest(candidate.preview))
  if (section) window.parent.postMessage({ source: previewMessage, type: 'select', section: section.id }, location.origin)
}

let observer: ResizeObserver | undefined
onMounted(() => {
  window.addEventListener('message', onMessage)
  document.addEventListener('click', onClick, true)
  window.addEventListener('scroll', measure, { passive: true })
  window.addEventListener('resize', onResize)
  observer = new ResizeObserver(measure)
  observer.observe(document.body)
  window.parent.postMessage({ source: previewMessage, type: 'ready' }, location.origin)
})
onBeforeUnmount(() => {
  window.removeEventListener('message', onMessage)
  document.removeEventListener('click', onClick, true)
  window.removeEventListener('scroll', measure)
  window.removeEventListener('resize', onResize)
  observer?.disconnect()
})
</script>

<template>
  <div>
    <PagePreview
      :page="id"
      :content="content"
    />
    <div
      v-if="target && box"
      class="preview-highlight"
      :style="{ top: `${box.top}px`, left: `${box.left}px`, width: `${box.width}px`, height: `${box.height}px` }"
      aria-hidden="true"
    >
      <span>En cours de modification : {{ target.label }}</span>
    </div>
  </div>
</template>

<style scoped>
.preview-highlight {
  position: absolute;
  z-index: 1000;
  pointer-events: none;
  border: 3px solid var(--color-primary);
  border-radius: var(--radius);
}

.preview-highlight span {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 4px 10px;
  font: 700 0.8rem var(--font-text);
  color: var(--color-secondary);
  background: var(--color-primary);
  border-radius: 99px;
}
</style>
