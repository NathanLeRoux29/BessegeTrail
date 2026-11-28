<script setup lang="ts">
import { isExternalUrl } from '#bessege/content/fields'
import type { FieldConstraints, InputField, SelectField, ToggleField } from '#bessege/content/forms'

// Un champ du formulaire de l'éditeur : libellé (EDI-10), astérisque et compteur
// tirés du schéma (CNT-03), aide, et erreur sous le champ (EDI-11).
const props = defineProps<{
  id: string
  field: InputField | ToggleField | SelectField
  constraints: FieldConstraints
  error?: string
}>()
const model = defineModel<unknown>()

const helpId = computed(() => props.field.help ? `${props.id}-aide` : undefined)
const errorId = computed(() => props.error ? `${props.id}-erreur` : undefined)
const describedBy = computed(() => [helpId.value, errorId.value].filter(Boolean).join(' ') || undefined)

const text = computed(() => typeof model.value === 'string' ? model.value : '')
// Compteur des textes à rédiger ; la limite technique d'un lien (500) n'en est pas une.
const counted = computed(() => ['text', 'textarea'].includes(props.field.type) && props.constraints.maxLength !== undefined && props.constraints.maxLength < 500)
// EDI-16 : seul un lien valide (https:// ou mailto:) peut être testé.
const testable = computed(() => props.field.type === 'url' && isExternalUrl(text.value.trim()))

const inputTypes = { text: 'text', url: 'url', email: 'email', number: 'number', datetime: 'datetime-local' } as const

function onInput(event: Event) {
  const value = (event.target as HTMLInputElement).value
  // Un nombre vide vaut null : chiffre non affiché (EPR-02).
  if (props.field.type === 'number') model.value = value === '' ? null : Number(value)
  else model.value = value
}
</script>

<template>
  <div
    v-if="field.type === 'toggle'"
    class="field"
  >
    <label class="switch">
      <input
        :id="id"
        type="checkbox"
        role="switch"
        :checked="Boolean(model)"
        :aria-describedby="describedBy"
        @change="model = ($event.target as HTMLInputElement).checked"
      >
      <span
        class="track"
        aria-hidden="true"
      />
      {{ field.label }}
    </label>
    <p
      v-if="field.help"
      :id="helpId"
      class="help"
    >
      {{ field.help }}
    </p>
  </div>

  <div
    v-else
    class="field"
    :class="{ 'has-error': error }"
  >
    <div class="field-row">
      <label :for="id">{{ field.label }}<span
        v-if="constraints.required"
        class="required"
      ><span aria-hidden="true"> *</span><span class="visually-hidden"> (obligatoire)</span></span></label>
      <span
        v-if="counted"
        class="counter"
        :class="{ over: text.length > constraints.maxLength! }"
      >{{ text.length }} / {{ constraints.maxLength }}</span>
    </div>

    <textarea
      v-if="field.type === 'textarea'"
      :id="id"
      class="input"
      :rows="field.rows ?? 4"
      :value="text"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      @input="onInput"
    />
    <select
      v-else-if="field.type === 'select'"
      :id="id"
      class="input"
      :value="model"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="describedBy"
      @change="model = ($event.target as HTMLSelectElement).value"
    >
      <option
        v-for="[value, label] in field.options"
        :key="value"
        :value="value"
      >
        {{ label }}
      </option>
    </select>
    <div
      v-else
      class="with-action"
    >
      <input
        :id="id"
        class="input"
        :type="inputTypes[field.type]"
        :value="field.type === 'number' ? (model ?? '') : text"
        :inputmode="field.type === 'number' ? 'decimal' : undefined"
        :step="field.type === 'number' ? 'any' : undefined"
        :placeholder="field.type === 'url' ? 'https://' : undefined"
        :list="'suggestions' in field && field.suggestions ? `${id}-suggestions` : undefined"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="describedBy"
        @input="onInput"
      >
      <datalist
        v-if="'suggestions' in field && field.suggestions"
        :id="`${id}-suggestions`"
      >
        <option
          v-for="[value, label] in field.suggestions"
          :key="value"
          :value="value"
          :label="label"
        />
      </datalist>
      <a
        v-if="testable"
        class="test-link"
        :href="text.trim()"
        target="_blank"
        rel="noopener"
        title="Tester le lien (nouvel onglet)"
      ><AdminIcon name="external" /><span class="visually-hidden">Tester le lien (nouvel onglet)</span></a>
    </div>

    <p
      v-if="field.help"
      :id="helpId"
      class="help"
    >
      {{ field.help }}
    </p>
    <p
      v-if="error"
      :id="errorId"
      class="error"
    >
      {{ error }}
    </p>
  </div>
</template>

<style scoped>
.field-row {
  display: flex;
  gap: 8px;
  align-items: baseline;
  justify-content: space-between;
}

.field-row label {
  font-size: 0.9rem;
  font-weight: 600;
}

.required { color: var(--color-danger); }

.counter {
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

.counter.over {
  font-weight: 700;
  color: var(--color-danger);
}

textarea.input {
  min-height: 96px;
  line-height: 1.45;
  resize: vertical;
}

.has-error .input { border-color: var(--color-danger); }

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

.with-action {
  display: flex;
  gap: 8px;
}

.test-link {
  display: inline-grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  color: var(--color-text);
  background: var(--color-background);
  border: 1px solid var(--admin-border);
  border-radius: 8px;
}

.test-link :deep(.admin-icon) {
  width: 16px;
  height: 16px;
}
</style>
