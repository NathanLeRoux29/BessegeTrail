<script setup lang="ts">
// Panneau dépliable d'une section du formulaire (EDI-02). La page décide lequel
// est déplié : un seul à la fois. Les champs d'un panneau replié ne sont pas rendus.
defineProps<{ id: string, label: string, open: boolean }>()
defineEmits<{ toggle: [] }>()
</script>

<template>
  <section
    class="panel"
    :class="{ 'is-open': open }"
  >
    <h3>
      <button
        class="panel-toggle"
        type="button"
        :aria-expanded="open"
        :aria-controls="`section-${id}`"
        @click="$emit('toggle')"
      >
        <AdminIcon name="chevron" /><span data-section-title>{{ label }}</span>
      </button>
    </h3>
    <div
      :id="`section-${id}`"
      class="panel-body"
      :hidden="!open"
    >
      <slot v-if="open" />
    </div>
  </section>
</template>

<style scoped>
.panel { border-bottom: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent); }

.panel.is-open { background: color-mix(in srgb, var(--color-neutral) 30%, var(--color-background)); }

h3 {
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
  padding: 12px 20px;
  font: 650 0.95rem var(--font-text);
  color: var(--color-text);
  text-align: left;
  cursor: pointer;
  background: none;
  border: 0;
}

.panel.is-open .panel-toggle { color: var(--color-secondary); }

.panel-toggle :deep(.admin-icon) {
  width: 16px;
  height: 16px;
  color: color-mix(in srgb, var(--color-text) 70%, transparent);
  transition: transform 0.15s;
}

.panel-toggle[aria-expanded='true'] :deep(.admin-icon) { transform: rotate(90deg); }

.panel-body { padding: 4px 20px 16px; }
</style>
