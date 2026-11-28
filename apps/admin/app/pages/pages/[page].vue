<script setup lang="ts">
import { editorPages } from '#bessege/content/pages'
import { editorMessage, previewMessage } from '~/utils/preview'

// Écran d'édition d'une page (spec 06) : l'aperçu à gauche, le formulaire à
// droite, conçu pour un écran d'au moins 1280 px (EDI-01). Une page par instance :
// changer de page remet l'écran à zéro.
definePageMeta({ key: route => route.fullPath })

const route = useRoute()
const page = editorPages.find(candidate => candidate.id === route.params.page)
if (!page) throw createError({ statusCode: 404, statusMessage: 'Page inconnue', fatal: true })
useHead({ title: `${page.label} · Back-office du Trail de Bessèges` })

// Copie de travail des blocs de la page : le brouillon, ou à défaut la version
// publiée. Le formulaire la modifie ; rien n'est enregistré sans action.
const requestFetch = useRequestFetch()
const { data: blocks } = await useAsyncData(`editor-${page.id}`, () => Promise.all(
  page.keys.map(key => requestFetch<{ published: unknown, draft: unknown }>(`/api/blocks/${key}`)),
))
if (!blocks.value) throw createError({ statusCode: 503, statusMessage: 'Contenu indisponible', fatal: true })
const working = reactive<Record<string, Record<string, unknown>>>(Object.fromEntries(
  page.keys.map((key, index) => [key, structuredClone(blocks.value![index]!.draft ?? blocks.value![index]!.published) as Record<string, unknown>]),
))

// EDI-02 : une seule section dépliée à la fois, la première à l'ouverture.
const openSection = ref<string | null>(page.sections[0]!.id)
function toggle(id: string) {
  openSection.value = openSection.value === id ? null : id
}

// EDI-05 : l'aperçu reçoit la copie de travail à chaque saisie, et quand il
// annonce qu'il est prêt (il a pu se charger avant l'éditeur, ou après).
const frame = ref<HTMLIFrameElement>()
function sendPreview() {
  frame.value?.contentWindow?.postMessage({ source: editorMessage, content: JSON.parse(JSON.stringify(working)) }, location.origin)
}
function onMessage(event: MessageEvent) {
  if (event.origin === location.origin && event.source === frame.value?.contentWindow && event.data?.source === previewMessage) sendPreview()
}
watch(working, sendPreview, { deep: true })
onMounted(() => {
  window.addEventListener('message', onMessage)
  sendPreview()
})
onBeforeUnmount(() => window.removeEventListener('message', onMessage))
</script>

<template>
  <div class="editor">
    <header class="editor-bar">
      <span class="kind">{{ page!.kind }}</span>
      <h1>{{ page!.label }}</h1>
    </header>

    <div class="editor-body">
      <section
        class="preview-pane"
        aria-label="Aperçu"
      >
        <iframe
          ref="frame"
          :src="`/apercu/${page!.id}`"
          title="Aperçu de la page avec les modifications en cours"
        />
      </section>

      <section
        class="form-pane"
        aria-label="Formulaire"
      >
        <div class="form-pane-head">
          <h2>Contenu</h2>
          <p>Dépliez une section pour la modifier. L’aperçu se met à jour pendant la saisie.</p>
        </div>
        <EditorPanel
          v-for="section in page!.sections"
          :id="section.id"
          :key="section.id"
          :label="section.label"
          :open="openSection === section.id"
          @toggle="toggle(section.id)"
        >
          <template v-if="sectionFields[section.id]">
            <FieldText
              v-for="field in sectionFields[section.id]"
              :id="`${section.id}-${field.path}`"
              :key="field.path"
              v-model="working[section.block]![field.path] as string"
              :label="field.label"
            />
          </template>
          <p
            v-else
            class="pending"
          >
            Les champs de cette section arrivent bientôt.
          </p>
        </EditorPanel>
      </section>
    </div>
  </div>
</template>

<style scoped>
.editor {
  display: grid;
  grid-template-rows: auto 1fr;
  height: 100vh;
}

.editor-bar {
  padding: 12px 20px;
  background: var(--color-background);
  border-bottom: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
}

.kind {
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
  text-transform: uppercase;
}

h1,
h2 {
  margin: 0;
  font-family: var(--font-text);
  line-height: 1.25;
  text-transform: none;
  color: var(--color-text);
}

h1 { font-size: 1.2rem; }

h2 { font-size: 1.05rem; }

.form-pane-head { padding: 16px 20px 8px; }

.form-pane-head p {
  margin: 4px 0 0;
  font-size: 0.82rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

/* Formulaire de largeur fixe, comme la maquette : à 1280 px, l'aperçu occupe
 * environ 60 % de l'écran d'édition. */
.editor-body {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 440px;
  min-height: 0;
}

.preview-pane {
  display: flex;
  min-width: 0;
  background: color-mix(in srgb, var(--color-neutral) 80%, var(--color-text));
}

iframe {
  flex: 1;
  border: 0;
}

.form-pane {
  overflow-y: auto;
  background: var(--color-background);
  border-left: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
}

.pending {
  margin: 0;
  font-size: 0.88rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}
</style>
