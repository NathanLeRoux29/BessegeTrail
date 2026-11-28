import type { BlockKey } from './blocks'
import { homeSectionKeys, infosSectionKeys } from './sections'
import { races } from './site'

// Section du formulaire de l'éditeur (EDI-02) : un panneau dépliable. Une épreuve
// est un seul bloc, réparti en plusieurs sections.
export interface EditorSection {
  id: string
  label: string
  block: BlockKey
  // Interrupteur « Visible / Masquée » (EDI-12) : sur la section qui porte le
  // champ `visible` du bloc.
  hideable: boolean
  // Partie de l'aperçu qui affiche la section (sélecteur CSS), mise en évidence
  // quand la section est dépliée (EDI-07). Les composants du site n'ont pas de
  // marqueur propre à l'éditeur.
  preview: string
}

// Pages de l'éditeur (CNT-09) : chacune regroupe ses blocs, publiés ou annulés
// ensemble. Chaque bloc appartient à une seule page.
export interface EditorPage {
  id: string
  label: string
  kind: 'Page' | 'Épreuve' | 'Page légale' | 'Éléments communs'
  // Adresse sur le site public (« Voir la page en ligne », EDI-23) ; les
  // éléments communs se voient sur l'accueil (EDI-03).
  path: string
  keys: BlockKey[]
  sections: EditorSection[]
}

const homeLabels: Record<typeof homeSectionKeys[number], string> = {
  'home.presentation': 'Présentation',
  'home.epreuves': 'Les épreuves',
  'home.galerie': 'Galerie',
  'home.benevoles': 'Bénévoles',
  'home.partenaires': 'Partenaires',
  'home.contact': 'Contact',
}

const infosLabels: Record<typeof infosSectionKeys[number], string> = {
  'infos.pratiques': 'Sur place',
  'infos.faq': 'Questions fréquentes',
}

// Sections dans l'ordre d'affichage de la page ; les blocs de la page s'en
// déduisent.
function page(id: string, label: string, kind: EditorPage['kind'], path: string, sections: EditorSection[]): EditorPage {
  return { id, label, kind, path, keys: [...new Set(sections.map(section => section.block))], sections }
}

function section(block: BlockKey, label: string, preview: string, { hideable = false, id = block as string } = {}): EditorSection {
  return { id, label, block, hideable, preview }
}

// Ancre de la section sur la page (ACC-03) : « home.galerie » → « #galerie ».
const anchor = (key: BlockKey) => `#${key.slice(key.indexOf('.') + 1)}`

export const editorPages: EditorPage[] = [
  page('accueil', 'Accueil', 'Page', '/', [
    section('home.hero', 'Bannière', '#accueil'),
    ...homeSectionKeys.map(key => section(key, homeLabels[key], anchor(key), { hideable: key !== 'home.epreuves' })),
  ]),
  page('infos-pratiques', 'Infos pratiques', 'Page', '/infos-pratiques', [
    section('infos.page', 'En-tête de la page', '.page-hero'),
    ...infosSectionKeys.map(key => section(key, infosLabels[key], anchor(key), { hideable: true })),
  ]),
  ...races.map(({ slug, name }) => {
    const key = `race.${slug}` as const
    return page(`epreuve-${slug}`, name, 'Épreuve', `/epreuves/${slug}`, [
      section(key, 'Informations générales', '.race-hero', { hideable: true, id: 'general' }),
      section(key, 'Parcours', '.race-layout > :first-child', { id: 'parcours' }),
      section(key, 'Inscription et résultats', '.race-aside', { id: 'liens' }),
    ])
  }),
  page('mentions-legales', 'Mentions légales', 'Page légale', '/mentions-legales', [section('page.mentions-legales', 'Contenu', '#contenu')]),
  page('confidentialite', 'Confidentialité', 'Page légale', '/confidentialite', [section('page.confidentialite', 'Contenu', '#contenu')]),
  page('elements-communs', 'Header, footer et paramètres', 'Éléments communs', '/', [
    section('settings', 'Paramètres généraux', '#accueil'),
    section('header', 'Header', '.site-header'),
    section('footer', 'Footer', '.site-footer'),
  ]),
]

export function pageBlockKeys(id: string): BlockKey[] | null {
  return editorPages.find(candidate => candidate.id === id)?.keys ?? null
}

export function pageSections(id: string): EditorSection[] | null {
  return editorPages.find(candidate => candidate.id === id)?.sections ?? null
}
