<script setup lang="ts">
import type { BlockKey } from '#bessege/content/blocks'
import { appendListItem, getAt, listLimit, moveListItem, newListItem, removeListItem, type ListField } from '#bessege/content/forms'
import type { FieldIssue } from '#bessege/content/validation'

// Liste d'éléments du formulaire (EDI-13) : ajouter, supprimer avec confirmation,
// monter et descendre. Chaque élément se replie ; ses champs sont ceux de la liste.
const props = defineProps<{
  field: ListField
  blockKey: BlockKey
  items: Record<string, unknown>[]
  // Erreurs relatives à l'objet qui porte la liste (« items.2.name »).
  issues: FieldIssue[]
  idPrefix: string
  pathPrefix: string
}>()

const { confirm } = useConfirm()
const listPath = computed(() => `${props.pathPrefix}${props.field.path}`)
const max = computed(() => listLimit(props.blockKey, listPath.value))
const article = computed(() => props.field.item.feminine ? { one: 'une', this: 'cette', removed: 'retirée', fresh: 'Nouvelle' } : { one: 'un', this: 'ce', removed: 'retiré', fresh: 'Nouveau' })

// Identifiant stable de chaque élément, qui le suit quand il monte ou descend.
const ids = new WeakMap<object, number>()
let nextId = 0
function idOf(item: object): number {
  const raw = toRaw(item)
  if (!ids.has(raw)) ids.set(raw, nextId++)
  return ids.get(raw)!
}
const domId = (item: object, part: string) => `${props.idPrefix}-${props.field.path}-${idOf(item)}-${part}`

// Repliés par défaut si la liste le demande ; un clic inverse l'état.
const toggled = reactive(new Set<number>())
const isOpen = (item: object) => props.field.collapsed ? toggled.has(idOf(item)) : !toggled.has(idOf(item))
function toggle(item: object) {
  const id = idOf(item)
  if (toggled.has(id)) toggled.delete(id)
  else toggled.add(id)
}

function titleOf(item: Record<string, unknown>): string {
  const value = getAt(item, props.field.item.title)
  return typeof value === 'string' && value.trim() ? value.trim() : `${article.value.fresh} ${props.field.item.name}`
}

function itemIssues(index: number): FieldIssue[] {
  const prefix = `${props.field.path}.${index}.`
  return props.issues.filter(issue => issue.path.startsWith(prefix)).map(issue => ({ ...issue, path: issue.path.slice(prefix.length) }))
}

const addButton = ref<{ $el: HTMLElement }>()

// Le focus suit l'élément déplacé ; en haut ou en bas, il passe sur l'autre flèche.
async function move(index: number, delta: -1 | 1) {
  const item = props.items[index]!
  moveListItem(props.items, index, delta)
  await nextTick()
  const button = document.getElementById(domId(item, delta < 0 ? 'up' : 'down')) as HTMLButtonElement | null
  if (button?.disabled) document.getElementById(domId(item, delta < 0 ? 'down' : 'up'))?.focus()
  else button?.focus()
}

async function add() {
  const added = appendListItem(props.items, newListItem(props.blockKey, listPath.value))
  if (props.field.collapsed) toggled.add(idOf(added))
  else toggled.delete(idOf(added))
  await nextTick()
  document.getElementById(domId(added, 'body'))?.querySelector<HTMLElement>('input, textarea, select')?.focus()
}

async function remove(index: number) {
  const name = props.field.item.name
  const confirmed = await confirm({
    title: `Supprimer ${article.value.this} ${name} ?`,
    text: `« ${titleOf(props.items[index]!)} » sera ${article.value.removed} de la page. Vous pourrez annuler tant que la page n’est pas publiée.`,
    confirm: 'Supprimer',
  })
  if (!confirmed) return
  removeListItem(props.items, index)
  await nextTick()
  addButton.value?.$el.focus()
}
</script>

<template>
  <fieldset class="list">
    <legend>
      <span class="list-label">{{ field.label }}</span>
      <span
        v-if="max"
        class="counter"
      >{{ items.length }} / {{ max }}</span>
    </legend>
    <p
      v-if="field.help"
      class="list-help"
    >
      {{ field.help }}
    </p>
    <ol>
      <li
        v-for="(item, index) in items"
        :key="idOf(item)"
        class="list-item"
      >
        <div class="item-head">
          <button
            class="item-toggle"
            type="button"
            :aria-expanded="isOpen(item)"
            :aria-controls="domId(item, 'body')"
            @click="toggle(item)"
          >
            <AdminIcon name="chevron" /><span data-item-title>{{ titleOf(item) }}</span>
          </button>
          <button
            :id="domId(item, 'up')"
            class="icon-button"
            type="button"
            :disabled="index === 0"
            :aria-label="`Monter : ${titleOf(item)}`"
            @click="move(index, -1)"
          >
            <AdminIcon name="up" />
          </button>
          <button
            :id="domId(item, 'down')"
            class="icon-button"
            type="button"
            :disabled="index === items.length - 1"
            :aria-label="`Descendre : ${titleOf(item)}`"
            @click="move(index, 1)"
          >
            <AdminIcon name="down" />
          </button>
          <button
            class="icon-button icon-button--danger"
            type="button"
            :aria-label="`Supprimer : ${titleOf(item)}`"
            @click="remove(index)"
          >
            <AdminIcon name="trash" />
          </button>
        </div>
        <div
          :id="domId(item, 'body')"
          class="item-body"
          :hidden="!isOpen(item)"
        >
          <FormFields
            v-if="isOpen(item)"
            :fields="field.fields"
            :block-key="blockKey"
            :block="item"
            :issues="itemIssues(index)"
            :id-prefix="`${idPrefix}-${field.path}-${idOf(item)}`"
            :path-prefix="`${listPath}.${index}.`"
          />
        </div>
      </li>
    </ol>
    <AppButton
      ref="addButton"
      compact
      variant="outline"
      :disabled="max !== undefined && items.length >= max"
      @click="add"
    >
      Ajouter {{ article.one }} {{ field.item.name }}
    </AppButton>
  </fieldset>
</template>

<style scoped>
.list {
  margin: 0 0 16px;
  padding: 0;
  border: 0;
}

legend {
  display: flex;
  justify-content: space-between;
  width: 100%;
  margin-bottom: 8px;
  padding: 0;
}

.list-label {
  font-size: 0.9rem;
  font-weight: 600;
}

.counter {
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

.list-help {
  margin: 0 0 8px;
  font-size: 0.8rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

ol {
  display: grid;
  gap: 10px;
  margin: 0 0 12px;
  padding: 0;
  list-style: none;
}

.list-item {
  background: var(--color-background);
  border: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
  border-radius: 8px;
}

.item-head {
  display: flex;
  gap: 2px;
  align-items: center;
  padding: 0 4px;
}

.item-toggle {
  display: flex;
  flex: 1;
  gap: 8px;
  align-items: center;
  min-width: 0;
  min-height: 44px;
  padding: 0 6px;
  font: 600 0.86rem var(--font-text);
  color: var(--color-text);
  text-align: left;
  cursor: pointer;
  background: none;
  border: 0;
}

.item-toggle span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.item-toggle :deep(.admin-icon) {
  width: 16px;
  height: 16px;
  transition: transform 0.15s;
}

.item-toggle[aria-expanded='true'] :deep(.admin-icon) { transform: rotate(90deg); }

.icon-button {
  display: grid;
  flex: none;
  place-items: center;
  width: 44px;
  height: 44px;
  color: var(--color-text);
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: 8px;
}

.icon-button:hover:not(:disabled) { background: color-mix(in srgb, var(--color-neutral) 60%, transparent); }

.icon-button:disabled {
  cursor: not-allowed;
  opacity: 0.35;
}

.icon-button--danger { color: var(--color-danger); }

.icon-button :deep(.admin-icon) {
  width: 17px;
  height: 17px;
}

.item-body {
  padding: 12px 12px 0;
  border-top: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
}
</style>
