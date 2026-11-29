<script setup lang="ts">
import type { RichField } from '#bessege/content/forms'
import { sanitizeRichText } from '#bessege/content/rich-text'

// Texte mis en forme (EDI-15) : une zone éditable et les seuls boutons autorisés.
// Le HTML produit est assaini à la validation (CNT-06) ; un texte collé l'est dès
// le collage, pour ne pas garder de styles de traitement de texte.
const props = defineProps<{
  id: string
  field: RichField
  error?: string
}>()
const model = defineModel<string>({ required: true })

const editor = ref<HTMLElement>()
const labelId = computed(() => `${props.id}-libelle`)
const describedBy = computed(() => [props.field.help && `${props.id}-aide`, props.error && `${props.id}-erreur`].filter(Boolean).join(' ') || undefined)

// La sélection est gardée quand le focus passe à la barre d'outils.
let range: Range | null = null
function saveSelection() {
  const selection = document.getSelection()
  if (selection?.rangeCount && editor.value?.contains(selection.anchorNode)) range = selection.getRangeAt(0).cloneRange()
}
function restoreSelection() {
  editor.value?.focus()
  if (!range) return
  const selection = document.getSelection()!
  selection.removeAllRanges()
  selection.addRange(range)
}

// Une zone vide du navigateur (« <br> », « <p><br></p> ») vaut un texte vide.
function emit() {
  const html = editor.value!.innerHTML
  model.value = editor.value!.textContent!.trim() === '' && !html.includes('<li') ? '' : html
}

// Nouveaux paragraphes en <p> (et non en <div>).
function onFocus() {
  document.execCommand('defaultParagraphSeparator', false, 'p')
}

function run(command: string, value?: string) {
  restoreSelection()
  document.execCommand(command, false, value)
  saveSelection()
  emit()
}

function heading() {
  const block = document.queryCommandValue('formatBlock').toLowerCase()
  run('formatBlock', block === 'h3' ? 'p' : 'h3')
}

function link() {
  restoreSelection()
  const url = window.prompt('Adresse du lien (https://… ou mailto:…)', 'https://')
  if (url && url !== 'https://') run('createLink', url.trim())
}

function paste(event: ClipboardEvent) {
  event.preventDefault()
  const html = event.clipboardData?.getData('text/html')
  const text = event.clipboardData?.getData('text/plain') ?? ''
  if (html) document.execCommand('insertHTML', false, sanitizeRichText(html))
  else document.execCommand('insertText', false, text)
  emit()
}

const tools = [
  { label: 'Gras', text: 'G', action: () => run('bold') },
  { label: 'Italique', text: 'I', action: () => run('italic') },
  { label: 'Lien', text: 'Lien', action: link },
  { label: 'Liste à puces', text: '• Liste', action: () => run('insertUnorderedList') },
  { label: 'Liste numérotée', text: '1. Liste', action: () => run('insertOrderedList') },
  { label: 'Intertitre', text: 'Titre', action: heading },
]

onMounted(() => {
  editor.value!.innerHTML = model.value
  document.addEventListener('selectionchange', saveSelection)
})
onBeforeUnmount(() => document.removeEventListener('selectionchange', saveSelection))

// Valeur changée hors de la zone (annulation des modifications) : on la recharge.
watch(model, (value) => {
  if (editor.value && value !== editor.value.innerHTML && !(value === '' && editor.value.textContent!.trim() === '')) editor.value.innerHTML = value
})
</script>

<template>
  <div
    class="field"
    :class="{ 'has-error': error }"
  >
    <span
      :id="labelId"
      class="label"
    >{{ field.label }}</span>
    <div
      class="toolbar"
      role="toolbar"
      :aria-label="`Mise en forme : ${field.label}`"
    >
      <button
        v-for="tool in tools"
        :key="tool.label"
        type="button"
        :title="tool.label"
        @mousedown.prevent
        @click="tool.action"
      >
        <span aria-hidden="true"><strong v-if="tool.label === 'Gras'">G</strong><em v-else-if="tool.label === 'Italique'">I</em><template v-else>{{ tool.text }}</template></span><span class="visually-hidden">{{ tool.label }}</span>
      </button>
    </div>
    <div
      :id="id"
      ref="editor"
      class="input rich"
      contenteditable="true"
      role="textbox"
      aria-multiline="true"
      :aria-labelledby="labelId"
      :aria-describedby="describedBy"
      :aria-invalid="error ? 'true' : undefined"
      @focus="onFocus"
      @input="emit"
      @paste="paste"
    />
    <p
      v-if="field.help"
      :id="`${id}-aide`"
      class="help"
    >
      {{ field.help }}
    </p>
    <p
      v-if="error"
      :id="`${id}-erreur`"
      class="error"
    >
      {{ error }}
    </p>
  </div>
</template>

<style scoped>
.label {
  font-size: 0.9rem;
  font-weight: 600;
}

.toolbar {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: -6px;
  padding: 4px;
  background: color-mix(in srgb, var(--color-neutral) 40%, var(--color-background));
  border: 1px solid var(--admin-border);
  border-bottom: 0;
  border-radius: 8px 8px 0 0;
}

.toolbar button {
  min-width: 36px;
  min-height: 36px;
  padding: 0 8px;
  font: 700 0.85rem var(--font-text);
  color: var(--color-text);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 6px;
}

.toolbar button:hover { background: color-mix(in srgb, var(--color-neutral) 80%, transparent); }

.rich {
  min-height: 140px;
  max-height: 420px;
  overflow-y: auto;
  line-height: 1.5;
  border-radius: 0 0 8px 8px;
}

.rich :deep(p),
.rich :deep(ul),
.rich :deep(ol) { margin: 0 0 0.6em; }

.rich :deep(h3) {
  margin: 0.4em 0;
  font-family: var(--font-text);
  font-size: 1rem;
  text-transform: none;
}

.has-error .rich { border-color: var(--color-danger); }

.help,
.error {
  margin: 0;
  font-size: 0.8rem;
}

.help { color: color-mix(in srgb, var(--color-text) 80%, transparent); }

.error {
  font-weight: 600;
  color: var(--color-danger);
}
</style>
