import { blockKeys, type BlockKey } from '../../../../packages/shared/shared/content/blocks'
import { editorPages } from '../../../../packages/shared/shared/content/pages'
import { races } from '../../../../packages/shared/shared/content/site'
import { pageStatus } from '../../../../packages/shared/shared/content/status'
import { readBlock } from './blocks'

// Tableau de bord : ce qui reste à publier ou à compléter (DSH-11 à DSH-13), et
// l'état de chaque page (DSH-14).

export interface TodoItem {
  page: string
  label: string
  detail: string
}

type Block = Record<string, unknown>

function readAll(path: string) {
  return Object.fromEntries(blockKeys.map(key => [key, readBlock(path, key)])) as Record<BlockKey, ReturnType<typeof readBlock>>
}

// Images porteuses d'information (src et alt) dont le texte alternatif manque.
function hasImageWithoutAlt(value: unknown): boolean {
  if (Array.isArray(value)) return value.some(hasImageWithoutAlt)
  if (!value || typeof value !== 'object') return false
  const node = value as Block
  if (typeof node.src === 'string' && node.src && typeof node.alt === 'string' && !node.alt.trim()) return true
  return Object.values(node).some(hasImageWithoutAlt)
}

export function todoList(path: string, now = new Date()): TodoItem[] {
  const all = readAll(path)
  // Contenu tel que l'éditeur le voit : le brouillon, sinon la version publiée.
  const current = (key: BlockKey) => (all[key].draft ?? all[key].published) as Block

  // DSH-11 : modifications non publiées, page par page.
  const drafts = editorPages
    .filter(page => page.keys.some(key => all[key].draft !== null))
    .map(page => ({ page: page.id, label: `${page.label} : modifications non publiées`, detail: pageStatus(page.keys.map(key => all[key]), false, now).detail }))

  // DSH-12 : contenus incomplets.
  const incomplete: TodoItem[] = []
  for (const { slug } of races) {
    const race = current(`race.${slug}`)
    const page = editorPages.find(candidate => candidate.id === `epreuve-${slug}`)!
    if (race.visible && !race.registerUrl) incomplete.push({ page: page.id, label: `${page.label} : lien d’inscription manquant`, detail: 'Le bouton « S’inscrire » ne s’affiche pas sur la page de l’épreuve.' })
  }
  for (const page of editorPages) {
    for (const section of page.sections) {
      if (page.sections.find(candidate => candidate.block === section.block) !== section) continue
      if (hasImageWithoutAlt(current(section.block))) incomplete.push({ page: page.id, label: `${page.label} : image sans texte alternatif`, detail: `${section.label} : décrivez l’image pour les personnes malvoyantes.` })
    }
  }
  if (!current('settings').startDate) {
    incomplete.push({ page: 'elements-communs', label: 'Header, footer et paramètres : date de départ non renseignée', detail: 'Le compte à rebours ne s’affiche pas.' })
  }

  return [...drafts, ...incomplete]
}

export interface PageTile {
  id: string
  label: string
  kind: string
  state: 'Publié' | 'Brouillon' | 'Masquée'
}

// DSH-14 : une tuile par page ; une épreuve masquée en ligne est « Masquée ».
export function pageTiles(path: string): PageTile[] {
  const all = readAll(path)
  return editorPages.map(({ id, label, kind, keys }) => {
    let state: PageTile['state'] = 'Publié'
    if (keys.some(key => all[key].draft !== null)) state = 'Brouillon'
    else if (kind === 'Épreuve' && !(all[keys[0]!].published as Block).visible) state = 'Masquée'
    return { id, label, kind, state }
  })
}
