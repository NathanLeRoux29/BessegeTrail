<script setup lang="ts">
import type { BlockKey } from '#bessege/content/blocks'
import { fieldConstraints, getAt, setAt, type FormField } from '#bessege/content/forms'
import type { FieldIssue } from '#bessege/content/validation'

// Champs d'une section, liés à la copie de travail de son bloc : chaque saisie
// modifie le bloc (et l'aperçu), sans enregistrer. Lignes et groupes imbriqués.
const props = defineProps<{
  fields: FormField[]
  blockKey: BlockKey
  block: Record<string, unknown>
  issues: FieldIssue[]
  idPrefix: string
  // Chemin de l'objet lié depuis la racine du bloc (« items.2. ») : contraintes.
  pathPrefix?: string
}>()

const errorFor = (path: string) => props.issues.find(issue => issue.path === path)?.message
// Erreurs des sous-champs d'un champ (texte alternatif d'une image).
// Un chemin vide (élément de liste qui est une image) garde toutes les erreurs.
const fieldIssues = (path: string) => path
  ? props.issues.filter(issue => issue.path.startsWith(`${path}.`)).map(issue => ({ ...issue, path: issue.path.slice(path.length + 1) }))
  : props.issues
</script>

<template>
  <template
    v-for="(field, index) in fields"
    :key="index"
  >
    <div
      v-if="field.type === 'row'"
      class="row"
    >
      <FormFields
        :fields="field.fields"
        :block-key="blockKey"
        :block="block"
        :issues="issues"
        :id-prefix="idPrefix"
        :path-prefix="pathPrefix"
      />
    </div>
    <fieldset
      v-else-if="field.type === 'group'"
      class="group"
    >
      <legend>{{ field.label }}</legend>
      <p
        v-if="field.help"
        class="group-help"
      >
        {{ field.help }}
      </p>
      <FormFields
        :fields="field.fields"
        :block-key="blockKey"
        :block="block"
        :issues="issues"
        :id-prefix="idPrefix"
        :path-prefix="pathPrefix"
      />
    </fieldset>
    <FormList
      v-else-if="field.type === 'list'"
      :field="field"
      :block-key="blockKey"
      :items="getAt(block, field.path) as Record<string, unknown>[]"
      :issues="issues"
      :id-prefix="idPrefix"
      :path-prefix="pathPrefix ?? ''"
    />
    <p
      v-else-if="field.type === 'note'"
      class="note"
    >
      {{ field.text }}<template v-if="field.link">
        <NuxtLink :to="field.link.to">
          {{ field.link.label }}
        </NuxtLink>
      </template>
    </p>
    <FormRaceLinks v-else-if="field.type === 'raceLinks'" />
    <FormRichText
      v-else-if="field.type === 'rich'"
      :id="`${idPrefix}-${field.path}`"
      :field="field"
      :error="errorFor(field.path)"
      :model-value="getAt(block, field.path) as string"
      @update:model-value="setAt(block, field.path, $event)"
    />
    <FormUpload
      v-else-if="field.type === 'image' || field.type === 'file'"
      :id="`${idPrefix}-${field.path || 'fichier'}`"
      :field="field"
      :block-key="blockKey"
      :issues="fieldIssues(field.path)"
      :path-prefix="pathPrefix"
      :model-value="getAt(block, field.path) as string"
      @update:model-value="setAt(block, field.path, $event)"
    />
    <FormInput
      v-else
      :id="`${idPrefix}-${field.path}`"
      :field="field"
      :constraints="fieldConstraints(blockKey, `${pathPrefix ?? ''}${field.path}`)"
      :error="errorFor(field.path)"
      :model-value="getAt(block, field.path)"
      @update:model-value="setAt(block, field.path, $event)"
    />
  </template>
</template>

<style scoped>
.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 12px;
  align-items: start;
}

.group {
  margin: 0 0 16px;
  padding: 12px 12px 0;
  border: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
  border-radius: 8px;
}

.group legend {
  padding: 0 6px;
  font-size: 0.9rem;
  font-weight: 600;
}

.note {
  display: grid;
  gap: 4px;
  margin: 0 0 16px;
  padding: 10px 12px;
  font-size: 0.84rem;
  color: var(--color-info);
  background: var(--color-info-bg);
  border-radius: 8px;
}

.note a {
  justify-self: start;
  font-weight: 600;
  color: inherit;
}

.group-help {
  margin: 0 0 10px;
  font-size: 0.8rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}
</style>
