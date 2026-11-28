<script setup lang="ts">
import type { BlockKey } from '#bessege/content/blocks'
import { fieldConstraints, type UploadField } from '#bessege/content/forms'
import type { FieldIssue } from '#bessege/content/validation'
import { uploadFile } from '~/utils/upload'

// Champ image ou fichier (EDI-14) : miniature (ou nom et taille), bouton
// « Remplacer », barre de progression pendant l'envoi, et texte alternatif pour
// une image porteuse d'information (CNT-24). La valeur garde sa forme : chemin
// seul (logo), image avec ou sans texte alternatif, fichier avec sa taille.
type Upload = string | { src: string, alt?: string, width?: number, height?: number, size?: number }

const props = defineProps<{
  id: string
  field: UploadField
  blockKey: BlockKey
  // Erreurs relatives au champ (« alt »).
  issues: FieldIssue[]
  pathPrefix?: string
}>()
const model = defineModel<Upload>({ required: true })

const src = computed(() => typeof model.value === 'string' ? model.value : model.value.src)
const hasAlt = computed(() => typeof model.value === 'object' && 'alt' in model.value)
const fileName = computed(() => src.value.split('/').pop() ?? '')
const size = computed(() => typeof model.value === 'object' ? model.value.size : undefined)
const isImage = computed(() => props.field.type === 'image')

const formats = {
  image: 'JPEG, PNG ou WebP, 10 Mo au plus. Convertie et redimensionnée automatiquement.',
  logo: 'PNG, WebP ou SVG, 10 Mo au plus. Converti automatiquement.',
  pdf: 'PDF, 10 Mo au plus.',
  gpx: 'GPX, 5 Mo au plus.',
}
const accept = { image: 'image/jpeg,image/png,image/webp', logo: 'image/png,image/webp,image/svg+xml', pdf: 'application/pdf,.pdf', gpx: '.gpx' }

// « 240 ko », « 1,2 Mo ».
function formatSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} ko`
  return `${(bytes / 1024 / 1024).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`
}

const input = ref<HTMLInputElement>()
const progress = ref<number | null>(null)
const uploadError = ref('')

async function onFile(event: Event) {
  const file = (event.target as HTMLInputElement).files?.[0]
  if (!file) return
  uploadError.value = ''
  progress.value = 0
  try {
    const result = await uploadFile(props.field.upload, file, (percent) => {
      progress.value = percent
    })
    model.value = typeof model.value === 'string' ? String(result.src) : { ...model.value, ...result }
  }
  catch (error) {
    uploadError.value = (error as Error).message
  }
  finally {
    progress.value = null
    input.value!.value = ''
  }
}

function clear() {
  model.value = typeof model.value === 'string' ? '' : { ...model.value, src: '', ...('width' in model.value ? { width: 0, height: 0 } : {}), ...('size' in model.value ? { size: 0 } : {}) }
}

const altField = { type: 'text', path: 'alt', label: 'Texte alternatif', help: 'Décrivez l’image pour les personnes malvoyantes.' } as const
const altError = computed(() => props.issues.find(issue => issue.path === 'alt')?.message)
</script>

<template>
  <fieldset class="field upload">
    <legend>{{ field.label }}</legend>
    <div class="media">
      <img
        v-if="isImage && src"
        class="thumb"
        :class="{ 'thumb--logo': field.upload === 'logo' }"
        :src="src"
        alt=""
      >
      <span
        v-else-if="!isImage && src"
        class="file-icon"
        aria-hidden="true"
      >{{ field.upload.toUpperCase() }}</span>
      <div class="media-info">
        <a
          v-if="!isImage && src"
          class="name"
          :href="src"
          target="_blank"
          rel="noopener"
        >{{ fileName }}<span class="visually-hidden"> (nouvel onglet)</span></a>
        <span
          v-else-if="src"
          class="name"
        >{{ fileName }}</span>
        <span
          v-if="size"
          class="name"
        >{{ formatSize(size) }}</span>
        <div class="media-actions">
          <AppButton
            compact
            variant="outline"
            :disabled="progress !== null"
            @click="input?.click()"
          >
            {{ src ? 'Remplacer' : isImage ? 'Choisir une image' : 'Choisir un fichier' }}<span class="visually-hidden"> : {{ field.label }}</span>
          </AppButton>
          <button
            v-if="src"
            class="remove"
            type="button"
            :disabled="progress !== null"
            @click="clear"
          >
            Retirer<span class="visually-hidden"> : {{ field.label }}</span>
          </button>
        </div>
        <progress
          v-if="progress !== null"
          :value="progress"
          max="100"
          :aria-label="`Envoi en cours : ${field.label}`"
        >
          {{ progress }} %
        </progress>
      </div>
      <input
        :id="`${id}-fichier`"
        ref="input"
        type="file"
        :accept="accept[field.upload]"
        hidden
        @change="onFile"
      >
    </div>
    <p class="help">
      <template v-if="field.help">
        {{ field.help }}
      </template>
      {{ formats[field.upload] }}
    </p>
    <p
      v-if="uploadError"
      class="error"
      role="alert"
    >
      {{ uploadError }}
    </p>
    <FormInput
      v-if="hasAlt && src"
      :id="`${id}-alt`"
      v-model="(model as { alt: string }).alt"
      :field="altField"
      :constraints="fieldConstraints(blockKey, [`${pathPrefix ?? ''}${field.path}`.replace(/\.$/, ''), 'alt'].filter(Boolean).join('.'))"
      :error="altError"
    />
  </fieldset>
</template>

<style scoped>
.upload {
  min-width: 0;
  padding: 0;
  border: 0;
}

legend {
  margin-bottom: 6px;
  padding: 0;
  font-size: 0.9rem;
  font-weight: 600;
}

.media {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px;
  background: color-mix(in srgb, var(--color-neutral) 25%, var(--color-background));
  border: 1px dashed color-mix(in srgb, var(--color-text) 30%, transparent);
  border-radius: 8px;
}

.thumb {
  flex: none;
  width: 96px;
  height: 64px;
  object-fit: cover;
  background: var(--color-neutral);
  border-radius: 6px;
}

.thumb--logo {
  object-fit: contain;
  background: var(--color-background);
}

.file-icon {
  display: grid;
  flex: none;
  place-items: center;
  width: 64px;
  height: 64px;
  font-size: 0.8rem;
  font-weight: 800;
  color: var(--color-secondary);
  background: color-mix(in srgb, var(--color-secondary) 12%, var(--color-background));
  border-radius: 8px;
}

.media-info {
  display: grid;
  flex: 1;
  gap: 6px;
  min-width: 0;
}

.name {
  overflow: hidden;
  font-size: 0.82rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.media-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: center;
}

.remove {
  min-height: 44px;
  padding: 0 12px;
  font: 600 0.88rem var(--font-text);
  color: var(--color-danger);
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: 8px;
}

progress {
  width: 100%;
  height: 6px;
  accent-color: var(--color-secondary);
}

.help {
  margin: 6px 0 0;
  font-size: 0.8rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

.error {
  margin: 6px 0 0;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--color-danger);
}

.upload :deep(.field) { margin: 12px 0 0; }
</style>
