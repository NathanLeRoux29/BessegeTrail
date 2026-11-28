<script setup lang="ts">
import { editorPages } from '#bessege/content/pages'

// Écran d'édition d'une page (spec 06) : l'aperçu à gauche, le formulaire à
// droite, conçu pour un écran d'au moins 1280 px (EDI-01). Une page par instance :
// changer de page remet l'écran à zéro.
definePageMeta({ key: route => route.fullPath })

const route = useRoute()
const page = editorPages.find(candidate => candidate.id === route.params.page)
if (!page) throw createError({ statusCode: 404, statusMessage: 'Page inconnue', fatal: true })
useHead({ title: `${page.label} · Back-office du Trail de Bessèges` })

// EDI-02 : une seule section dépliée à la fois, la première à l'ouverture.
const openSection = ref<string | null>(page.sections[0]!.id)
function toggle(id: string) {
  openSection.value = openSection.value === id ? null : id
}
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
      />

      <section
        class="form-pane"
        aria-label="Formulaire"
      >
        <div class="form-pane-head">
          <h2>Contenu</h2>
          <p>Dépliez une section pour la modifier.</p>
        </div>
        <EditorPanel
          v-for="section in page!.sections"
          :id="section.id"
          :key="section.id"
          :label="section.label"
          :open="openSection === section.id"
          @toggle="toggle(section.id)"
        >
          <p class="pending">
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
  min-width: 0;
  background: color-mix(in srgb, var(--color-neutral) 80%, var(--color-text));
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
