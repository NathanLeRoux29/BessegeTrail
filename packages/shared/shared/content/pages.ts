import type { BlockKey } from './blocks'
import { homeSectionKeys, infosSectionKeys } from './sections'
import { races } from './site'

// Pages de l'éditeur (CNT-09) : chacune regroupe ses blocs, publiés ou annulés
// ensemble. Chaque bloc appartient à une seule page.
export interface EditorPage {
  id: string
  label: string
  keys: BlockKey[]
}

export const editorPages: EditorPage[] = [
  { id: 'accueil', label: 'Accueil', keys: ['home.hero', ...homeSectionKeys] },
  { id: 'infos-pratiques', label: 'Infos pratiques', keys: ['infos.page', ...infosSectionKeys] },
  ...races.map(race => ({ id: `epreuve-${race.slug}`, label: race.name, keys: [`race.${race.slug}` as const] })),
  { id: 'mentions-legales', label: 'Mentions légales', keys: ['page.mentions-legales'] },
  { id: 'confidentialite', label: 'Politique de confidentialité', keys: ['page.confidentialite'] },
  { id: 'elements-communs', label: 'Éléments communs', keys: ['settings', 'header', 'footer'] },
]

export function pageBlockKeys(page: string): BlockKey[] | null {
  return editorPages.find(candidate => candidate.id === page)?.keys ?? null
}
