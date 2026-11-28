<script setup lang="ts">
// Panneau dépliable d'une section du formulaire (EDI-02). La page décide lequel
// est déplié : un seul à la fois. Les champs d'un panneau replié ne sont pas
// rendus. Une section masquable a son interrupteur « Visible / Masquée » (EDI-12) ;
// le nombre d'erreurs de ses champs s'affiche dans son titre (EDI-11).
withDefaults(defineProps<{
  id: string
  label: string
  open: boolean
  hideable?: boolean
  errors?: number
  // « section » ou « épreuve », pour le message d'une section masquée.
  noun?: string
}>(), { hideable: false, errors: 0, noun: 'section' })
defineEmits<{ toggle: [] }>()
const visible = defineModel<boolean>('visible', { default: true })
</script>

<template>
  <section
    class="panel"
    :class="{ 'is-open': open, 'is-hidden': hideable && !visible }"
  >
    <div class="panel-head">
      <h3>
        <button
          class="panel-toggle"
          type="button"
          :aria-expanded="open"
          :aria-controls="`section-${id}`"
          @click="$emit('toggle')"
        >
          <AdminIcon name="chevron" /><span data-section-title>{{ label }}</span><span
            v-if="errors"
            class="panel-errors"
          >{{ errors }} erreur{{ errors > 1 ? 's' : '' }}</span>
        </button>
      </h3>
      <label
        v-if="hideable"
        class="switch"
      >
        <input
          v-model="visible"
          type="checkbox"
          role="switch"
        >
        <span
          class="track"
          aria-hidden="true"
        />
        <span class="visually-hidden">{{ label }} : </span>{{ visible ? 'Visible' : 'Masquée' }}
      </label>
    </div>
    <div
      :id="`section-${id}`"
      class="panel-body"
      :hidden="!open"
    >
      <template v-if="open">
        <p
          v-if="hideable && !visible"
          class="hidden-note"
        >
          <AdminIcon name="eyeOff" />Cette {{ noun }} est masquée : elle n’apparaîtra pas sur le site.
        </p>
        <slot />
      </template>
    </div>
  </section>
</template>

<style scoped>
.panel { border-bottom: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent); }

.panel.is-open { background: color-mix(in srgb, var(--color-neutral) 30%, var(--color-background)); }

.panel-head {
  display: flex;
  gap: 10px;
  align-items: center;
  padding-right: 16px;
}

h3 {
  flex: 1;
  margin: 0;
  font: inherit;
  text-transform: none;
}

.panel-toggle {
  display: flex;
  gap: 10px;
  align-items: center;
  width: 100%;
  min-height: 48px;
  padding: 12px 4px 12px 20px;
  font: 650 0.95rem var(--font-text);
  color: var(--color-text);
  text-align: left;
  cursor: pointer;
  background: none;
  border: 0;
}

.panel.is-open .panel-toggle { color: var(--color-secondary); }

.panel.is-hidden [data-section-title] {
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
  text-decoration: line-through;
}

.panel-toggle :deep(.admin-icon) {
  width: 16px;
  height: 16px;
  color: color-mix(in srgb, var(--color-text) 70%, transparent);
  transition: transform 0.15s;
}

.panel-toggle[aria-expanded='true'] :deep(.admin-icon) { transform: rotate(90deg); }

.panel-errors {
  padding: 1px 8px;
  font-size: 0.72rem;
  font-weight: 700;
  color: var(--color-danger);
  background: var(--color-danger-bg);
  border-radius: 99px;
}

.switch { font-size: 0.84rem; }

.panel-body { padding: 4px 20px 16px; }

.hidden-note {
  display: flex;
  gap: 8px;
  align-items: center;
  margin: 0 0 14px;
  padding: 10px 12px;
  font-size: 0.84rem;
  font-weight: 600;
  color: var(--color-warn);
  background: var(--color-warn-bg);
  border-radius: 8px;
}
</style>
