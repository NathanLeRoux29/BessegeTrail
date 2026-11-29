<script setup lang="ts">
import { sectionForms } from '#bessege/content/forms'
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

const { working, issues, errorCount, sectionErrors, unsaved, hasDraft, status, busy, save, publish, cancel, reload } = await useEditorPage(page)
const { confirm } = useConfirm()
const { notify } = useToasts()
const siteUrl = useRuntimeConfig().public.siteUrl.replace(/\/$/, '')

// EDI-21 : quitter avec des saisies non enregistrées demande confirmation, dans
// le back-office (autre page, même éditeur) comme en fermant l'onglet.
async function confirmLeave() {
  if (!unsaved.value) return true
  return confirm({
    title: 'Quitter sans enregistrer ?',
    text: 'Vos saisies non enregistrées seront perdues.',
    confirm: 'Quitter la page',
    cancel: 'Rester sur la page',
  })
}
onBeforeRouteLeave(confirmLeave)
onBeforeRouteUpdate(confirmLeave)
function onBeforeUnload(event: BeforeUnloadEvent) {
  if (!unsaved.value) return
  event.preventDefault()
  event.returnValue = ''
}

// EDI-11 : avec des erreurs, rien n'est enregistré ; la première section fautive
// s'ouvre et son premier champ invalide prend le focus.
async function checkErrors(): Promise<boolean> {
  if (!errorCount.value) return true
  notify(`${errorCount.value} erreur${errorCount.value > 1 ? 's' : ''} à corriger avant d’enregistrer.`, 'error')
  const section = page!.sections.find(candidate => sectionErrors(candidate) > 0)
  if (section && openSection.value !== section.id) {
    openSection.value = section.id
    sendFocus(true)
  }
  await nextTick()
  document.querySelector<HTMLElement>('.form-pane [aria-invalid="true"]')?.focus()
  return false
}

async function onSave() {
  if (await checkErrors()) await save()
}

async function onPublish() {
  if (!await checkErrors()) return
  const confirmed = await confirm({
    title: 'Publier cette page ?',
    text: 'Les modifications seront visibles par tous les visiteurs du site.',
    confirm: 'Publier',
  })
  if (confirmed) await publish()
}

async function onCancel() {
  const confirmed = await confirm({
    title: 'Annuler les modifications ?',
    text: 'Les modifications non publiées de cette page seront perdues : la version en ligne sera rétablie.',
    confirm: 'Annuler les modifications',
    cancel: 'Garder les modifications',
  })
  if (confirmed) await cancel()
}

// EDI-02 : une seule section dépliée à la fois, la première à l'ouverture.
const openSection = ref<string | null>(page.sections[0]!.id)
function toggle(id: string) {
  openSection.value = openSection.value === id ? null : id
  sendFocus(true)
}

// EDI-05 : l'aperçu reçoit la copie de travail à chaque saisie, et quand il
// annonce qu'il est prêt (il a pu se charger avant l'éditeur, ou après).
const frame = ref<HTMLIFrameElement>()
function post(message: Record<string, unknown>) {
  frame.value?.contentWindow?.postMessage({ source: editorMessage, ...message }, location.origin)
}
function sendPreview() {
  post({ type: 'content', content: JSON.parse(JSON.stringify(working)) })
}
// EDI-07 : la section dépliée est mise en évidence dans l'aperçu, qui défile
// jusqu'à elle quand l'éditeur la déplie.
function sendFocus(scroll: boolean) {
  const section = page!.sections.find(candidate => candidate.id === openSection.value)
  post({ type: 'focus', target: section ? { selector: section.preview, label: section.label } : null, scroll })
}
// EDI-08 : un clic sur une section de l'aperçu déplie son formulaire.
async function select(id: string) {
  if (openSection.value === id || !page!.sections.some(section => section.id === id)) return
  openSection.value = id
  sendFocus(false)
  await nextTick()
  document.getElementById(`section-${id}`)?.parentElement?.scrollIntoView({ block: 'start', behavior: 'smooth' })
}

function onMessage(event: MessageEvent) {
  if (event.origin !== location.origin || event.source !== frame.value?.contentWindow || event.data?.source !== previewMessage) return
  if (event.data.type === 'select') return select(event.data.section)
  sendPreview()
  sendFocus(false)
}
watch(working, sendPreview, { deep: true })

// EDI-06 : largeur ordinateur (1280 px, réduite pour tenir dans la colonne) ou
// mobile (390 px).
const device = ref<'desktop' | 'mobile'>('desktop')
const stage = ref<HTMLElement>()
const stageSize = reactive({ width: 0, height: 0 })
let observer: ResizeObserver | undefined
const frameStyle = computed(() => {
  if (!stageSize.width) return undefined
  const width = stageSize.width - 32
  const height = stageSize.height - 32
  if (device.value === 'mobile') return { width: '390px', height: `${height - 20}px` }
  const scale = Math.min(1, width / 1280)
  return { width: '1280px', height: `${height / scale}px`, transform: `scale(${scale})` }
})

onMounted(() => {
  window.addEventListener('beforeunload', onBeforeUnload)
  window.addEventListener('message', onMessage)
  sendPreview()
  sendFocus(false)
  observer = new ResizeObserver(([entry]) => {
    stageSize.width = entry!.contentRect.width
    stageSize.height = entry!.contentRect.height
  })
  observer.observe(stage.value!)
})
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', onBeforeUnload)
  window.removeEventListener('message', onMessage)
  observer?.disconnect()
})
</script>

<template>
  <div class="editor">
    <header class="editor-bar">
      <div>
        <span class="kind">{{ page!.kind }}</span>
        <h1>{{ page!.label }}</h1>
        <!-- EDI-17 : état de la page et dernière action. -->
        <div
          class="status"
          role="status"
          aria-label="État de la page"
        >
          <span :class="['badge', `badge--${status.tone}`]">{{ status.label }}</span>
          <span class="status-detail">{{ status.detail }}</span>
        </div>
      </div>
      <div class="actions">
        <VersionHistory
          :page="page!.id"
          :unsaved="unsaved"
          @restored="reload"
        />
        <button
          class="cancel"
          type="button"
          :disabled="busy || (!unsaved && !hasDraft)"
          @click="onCancel"
        >
          Annuler les modifications
        </button>
        <AppButton
          compact
          variant="outline"
          :disabled="busy || !unsaved"
          @click="onSave"
        >
          {{ errorCount ? `Enregistrer (${errorCount} erreur${errorCount > 1 ? 's' : ''})` : 'Enregistrer le brouillon' }}
        </AppButton>
        <AppButton
          compact
          :disabled="busy || (!unsaved && !hasDraft)"
          @click="onPublish"
        >
          Publier
        </AppButton>
      </div>
    </header>

    <div class="editor-body">
      <section
        class="preview-pane"
        aria-label="Aperçu"
      >
        <div class="preview-toolbar">
          <div
            class="segmented"
            role="group"
            aria-label="Taille de l’aperçu"
          >
            <button
              type="button"
              :aria-pressed="device === 'desktop'"
              @click="device = 'desktop'"
            >
              <AdminIcon name="desktop" />Ordinateur
            </button>
            <button
              type="button"
              :aria-pressed="device === 'mobile'"
              @click="device = 'mobile'"
            >
              <AdminIcon name="mobile" />Mobile
            </button>
          </div>
          <span class="hint">Cliquez sur une partie de l’aperçu pour la modifier.</span>
          <!-- EDI-23 : la version publiée, dans un nouvel onglet. -->
          <a
            v-if="siteUrl"
            class="live-link"
            :href="`${siteUrl}${page!.path}`"
            target="_blank"
            rel="noopener"
          ><AdminIcon name="external" />Voir la page en ligne<span class="visually-hidden"> (nouvel onglet)</span></a>
        </div>
        <div
          ref="stage"
          class="preview-stage"
        >
          <div
            class="preview-frame"
            :class="{ 'preview-frame--mobile': device === 'mobile' }"
            :style="frameStyle"
          >
            <iframe
              ref="frame"
              :src="`/apercu/${page!.id}`"
              title="Aperçu de la page avec les modifications en cours"
            />
          </div>
        </div>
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
          v-model:visible="(working[section.block]! as { visible: boolean }).visible"
          :label="section.label"
          :open="openSection === section.id"
          :hideable="section.hideable"
          :errors="sectionErrors(section)"
          :noun="section.block.startsWith('race.') ? 'épreuve' : 'section'"
          @toggle="toggle(section.id)"
        >
          <FormFields
            v-if="sectionForms[section.id]"
            :fields="sectionForms[section.id]!"
            :block-key="section.block"
            :block="working[section.block]!"
            :issues="issues[section.block]!"
            :id-prefix="section.id"
          />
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
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 8px 14px;
  align-items: center;
  padding: 12px 20px;
  background: var(--color-background);
  border-bottom: 1px solid color-mix(in srgb, var(--color-text) 12%, transparent);
}

.actions {
  display: flex;
  gap: 8px;
  align-items: center;
}

.status {
  display: flex;
  margin-top: 4px;
  flex-wrap: wrap;
  gap: 4px 10px;
  align-items: center;
}

.badge {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  padding: 3px 10px;
  font-size: 0.78rem;
  font-weight: 650;
  white-space: nowrap;
  border-radius: 99px;
}

.badge::before {
  width: 7px;
  height: 7px;
  content: '';
  background: currentColor;
  border-radius: 99px;
}

.badge--ok {
  color: var(--color-ok);
  background: var(--color-ok-bg);
}

.badge--info {
  color: var(--color-info);
  background: var(--color-info-bg);
}

.badge--warn {
  color: var(--color-warn);
  background: var(--color-warn-bg);
}

.status-detail {
  font-size: 0.8rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

.cancel {
  min-height: 44px;
  padding: 0 12px;
  font: 600 0.9rem var(--font-text);
  color: var(--color-text);
  cursor: pointer;
  background: none;
  border: 0;
  border-radius: 8px;
}

.cancel:disabled {
  cursor: not-allowed;
  opacity: 0.45;
}

.live-link {
  display: inline-flex;
  flex: none;
  white-space: nowrap;
  gap: 6px;
  align-items: center;
  min-height: 44px;
  margin-left: auto;
  padding: 0 12px;
  font-size: 0.86rem;
  font-weight: 600;
  color: var(--color-text);
  text-decoration: none;
  background: var(--color-background);
  border: 1px solid var(--admin-border);
  border-radius: 8px;
}

.live-link :deep(.admin-icon) {
  width: 15px;
  height: 15px;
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
  display: grid;
  grid-template-rows: auto 1fr;
  min-width: 0;
  min-height: 0;
  background: color-mix(in srgb, var(--color-neutral) 80%, var(--color-text));
}

.preview-toolbar {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px 16px;
  background: color-mix(in srgb, var(--color-neutral) 60%, var(--color-background));
  border-bottom: 1px solid color-mix(in srgb, var(--color-text) 18%, transparent);
}

.hint {
  flex: 1;
  min-width: 0;
  font-size: 0.8rem;
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
}

.segmented {
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  background: color-mix(in srgb, var(--color-neutral) 70%, var(--color-background));
  border-radius: 9px;
}

.segmented button {
  display: inline-flex;
  gap: 6px;
  align-items: center;
  min-height: 34px;
  padding: 6px 12px;
  font: 600 0.84rem var(--font-text);
  color: color-mix(in srgb, var(--color-text) 80%, transparent);
  cursor: pointer;
  background: transparent;
  border: 0;
  border-radius: 7px;
}

.segmented button[aria-pressed='true'] {
  color: var(--color-text);
  background: var(--color-background);
  box-shadow: 0 1px 3px color-mix(in srgb, var(--color-text) 12%, transparent);
}

.segmented :deep(.admin-icon) {
  width: 15px;
  height: 15px;
}

/* La page s'affiche à sa largeur réelle, réduite pour tenir dans la colonne. */
.preview-stage {
  position: relative;
  display: flex;
  justify-content: center;
  min-height: 0;
  padding: 16px;
  overflow: hidden;
}

.preview-frame {
  flex: none;
  width: 100%;
  height: 100%;
  overflow: hidden;
  background: var(--color-background);
  border-radius: 8px;
  box-shadow: 0 8px 30px color-mix(in srgb, var(--color-text) 15%, transparent);
  transform-origin: top center;
}

.preview-frame--mobile {
  box-sizing: content-box;
  border: 10px solid var(--color-text);
  border-radius: 32px;
}

iframe {
  display: block;
  width: 100%;
  height: 100%;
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
