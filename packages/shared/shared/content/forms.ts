import { z } from 'zod'
import { blockSchemas, infoIcons, type BlockKey } from './blocks'
import { editorPages } from './pages'
import { internalTargets } from './site'

// Formulaires de l'éditeur (spec 06, EDI-10) : les champs de chaque section, par
// identifiant de section (pages.ts). Le chemin désigne un champ du bloc
// (« cta.label ») ; la longueur maximale et le caractère obligatoire se lisent
// dans le schéma du bloc (fieldConstraints), jamais en double ici.

interface BaseInput {
  path: string
  label: string
  help?: string
}

export interface InputField extends BaseInput {
  type: 'text' | 'textarea' | 'url' | 'email' | 'number' | 'datetime'
  rows?: number
  // Valeurs proposées (valeur, libellé), sans en imposer : destination d'un lien.
  suggestions?: readonly (readonly [value: string, label: string])[]
}

export interface ToggleField extends BaseInput {
  type: 'toggle'
}

export interface SelectField extends BaseInput {
  type: 'select'
  options: readonly (readonly [value: string, label: string])[]
}

// Texte mis en forme (EDI-15) : gras, italique, lien, listes, intertitre.
export interface RichField extends BaseInput {
  type: 'rich'
}

// Image ou fichier envoyé au serveur (EDI-14), converti selon son type d'envoi
// (route /api/uploads/[upload]). La forme de la valeur dit s'il y a un texte
// alternatif (image porteuse d'information) ou non (décorative, logo).
interface BaseUpload extends BaseInput {
  upload: 'image' | 'logo' | 'pdf' | 'gpx'
}

export interface ImageField extends BaseUpload {
  type: 'image'
}

export interface FileField extends BaseUpload {
  type: 'file'
}

export type UploadField = ImageField | FileField

export type FormInput = InputField | ToggleField | SelectField | RichField | UploadField

// Deux champs côte à côte, ou un groupe titré.
export interface RowField {
  type: 'row'
  fields: FormField[]
}

export interface GroupField {
  type: 'group'
  label: string
  help?: string
  fields: FormField[]
}

// Liste d'éléments (EDI-13) : ajouter, supprimer, monter, descendre. Les champs
// d'un élément ont un chemin relatif à l'élément ; `item.title` désigne celui qui
// le nomme dans la liste.
export interface ListField {
  type: 'list'
  path: string
  label: string
  help?: string
  item: { name: string, feminine?: boolean, title: string }
  fields: FormField[]
  // Éléments repliés à l'ouverture (listes longues : galerie, FAQ…).
  collapsed?: boolean
}

// Texte d'aide entre les champs, avec un lien éventuel vers une autre page.
export interface NoteField {
  type: 'note'
  text: string
  link?: { label: string, to: string }
}

// Épreuves de l'accueil (section Les épreuves) : leur état et un lien vers leur
// éditeur ; chaque épreuve se modifie sur sa propre page.
export interface RaceLinksField {
  type: 'raceLinks'
}

export type FormField = FormInput | RowField | GroupField | ListField | NoteField | RaceLinksField

const title = (label = 'Titre'): InputField => ({ type: 'text', path: 'title', label })

// Bouton d'une section : texte et lien côte à côte.
const buttonRow = (path: string, linkLabel: string, help?: string): RowField => ({
  type: 'row',
  fields: [
    { type: 'text', path: `${path}.label`, label: 'Texte du bouton' },
    { type: 'url', path: `${path}.url`, label: linkLabel, ...(help && { help }) },
  ],
})

// Référencement d'une page (titre et description dans les moteurs de recherche).
const seoGroup: GroupField = {
  type: 'group',
  label: 'Référencement (Google)',
  help: 'Vide : titre et description par défaut, tirés de la page.',
  fields: [
    { type: 'text', path: 'seo.title', label: 'Titre dans Google' },
    { type: 'textarea', path: 'seo.description', label: 'Description dans Google', rows: 3 },
  ],
}

const infoIconLabels: Record<typeof infoIcons[number], string> = {
  lieu: 'Lieu',
  parking: 'Parking',
  dossard: 'Dossard',
  horaire: 'Horaire',
  douche: 'Douches',
  restauration: 'Restauration',
  info: 'Information',
}

// Libellé d'une cible interne du menu : « Accueil › Galerie », « Infos
// pratiques », « Épreuve › Trail 40 km ».
function targetLabel(target: string): string {
  const [path, anchor] = target.split('#')
  const page = editorPages.find(candidate => candidate.path === (path || '/') && candidate.id !== 'elements-communs')!
  if (!anchor) return page.kind === 'Épreuve' ? `Épreuve › ${page.label}` : page.label
  return `${page.label} › ${page.sections.find(section => section.preview === `#${anchor}`)?.label ?? anchor}`
}

const legalForm: FormField[] = [
  title(),
  { type: 'rich', path: 'text', label: 'Texte', help: 'Intertitres : bouton « Titre » de la barre de mise en forme.' },
  seoGroup,
]

export const sectionForms: Record<string, FormField[]> = {
  // Accueil (spec 02)
  'home.hero': [
    { type: 'image', path: 'image', label: 'Image de fond', upload: 'image', help: 'Photo paysage, au moins 1 600 px de large. Elle est assombrie automatiquement pour que le texte reste lisible.' },
    { type: 'textarea', path: 'subtitle', label: 'Sous-titre', rows: 3 },
    buttonRow('cta', 'Lien du bouton', 'Vide : lien d’inscription général (Paramètres généraux).'),
    { type: 'toggle', path: 'showCountdown', label: 'Afficher le compte à rebours', help: 'Calculé à partir de la date de départ (Paramètres généraux).' },
    { type: 'text', path: 'afterText', label: 'Texte affiché après le départ', help: 'Remplace le compte à rebours une fois la course passée.' },
  ],
  'home.presentation': [
    title(),
    { type: 'rich', path: 'text', label: 'Texte' },
    { type: 'image', path: 'image', label: 'Image (facultative)', upload: 'image' },
  ],
  'home.epreuves': [
    title(),
    { type: 'textarea', path: 'intro', label: 'Texte d’introduction', rows: 2 },
    { type: 'raceLinks' },
  ],
  'home.galerie': [
    title(),
    {
      type: 'list',
      path: 'photos',
      label: 'Photos',
      item: { name: 'photo', feminine: true, title: 'alt' },
      collapsed: true,
      fields: [{ type: 'image', path: '', label: 'Photo', upload: 'image' }],
    },
  ],
  'home.benevoles': [
    title(),
    { type: 'rich', path: 'text', label: 'Texte' },
    { type: 'image', path: 'image', label: 'Image (facultative)', upload: 'image' },
    buttonRow('button', 'Lien du formulaire', 'Ex. Google Forms. Vide : pas de bouton.'),
  ],
  'home.partenaires': [title(), {
    type: 'list',
    path: 'items',
    label: 'Partenaires',
    item: { name: 'partenaire', title: 'name' },
    collapsed: true,
    fields: [
      { type: 'text', path: 'name', label: 'Nom', help: 'Sert aussi de texte alternatif du logo.' },
      { type: 'image', path: 'logo', label: 'Logo', upload: 'logo' },
      { type: 'url', path: 'url', label: 'Site du partenaire (facultatif)' },
    ],
  }],
  'home.contact': [
    title(),
    { type: 'textarea', path: 'text', label: 'Texte d’introduction', rows: 3 },
    { type: 'note', text: 'L’adresse e-mail et les réseaux sociaux se modifient dans les paramètres généraux.', link: { label: 'Header, footer et paramètres', to: '/pages/elements-communs' } },
  ],
  // Infos pratiques (spec 10)
  'infos.page': [
    title('Titre de la page'),
    { type: 'textarea', path: 'intro', label: 'Texte d’introduction', rows: 3 },
    seoGroup,
  ],
  'infos.pratiques': [
    title(),
    {
      type: 'list',
      path: 'items',
      label: 'Blocs d’information',
      item: { name: 'bloc', title: 'title' },
      fields: [
        { type: 'select', path: 'icon', label: 'Icône', options: infoIcons.map(icon => [icon, infoIconLabels[icon]] as const) },
        { type: 'text', path: 'title', label: 'Titre' },
        { type: 'textarea', path: 'text', label: 'Texte', rows: 3 },
      ],
    },
    { type: 'text', path: 'address', label: 'Adresse du lieu de départ' },
    { type: 'url', path: 'mapUrl', label: 'Lien « Voir sur la carte »', help: 'Copiez le lien de partage Google Maps ou OpenStreetMap.' },
    { type: 'file', path: 'rules', label: 'Règlement (PDF)', upload: 'pdf' },
  ],
  'infos.faq': [
    title(),
    {
      type: 'list',
      path: 'items',
      label: 'Questions',
      item: { name: 'question', feminine: true, title: 'question' },
      collapsed: true,
      fields: [
        { type: 'text', path: 'question', label: 'Question' },
        { type: 'rich', path: 'answer', label: 'Réponse' },
      ],
    },
  ],
  // Épreuves (spec 03) : un bloc par épreuve, en trois sections.
  'general': [
    { type: 'text', path: 'name', label: 'Nom de l’épreuve' },
    { type: 'row', fields: [
      { type: 'select', path: 'type', label: 'Type', options: [['Trail', 'Trail'], ['Randonnée', 'Randonnée'], ['Marche', 'Marche']] },
      { type: 'text', path: 'start', label: 'Départ', help: 'Ex. « Samedi 17 avril, 7 h 30 »' },
    ] },
    { type: 'row', fields: [
      { type: 'number', path: 'distance', label: 'Distance (km)', help: 'Vide : non affichée.' },
      { type: 'number', path: 'elevationGain', label: 'Dénivelé positif (m)', help: 'Vide : non affiché.' },
    ] },
    { type: 'text', path: 'price', label: 'Tarif', help: 'Texte libre, ex. « 25 € en ligne, 30 € sur place »' },
    { type: 'image', path: 'image', label: 'Image de bannière et de carte', upload: 'image' },
  ],
  'parcours': [
    { type: 'rich', path: 'description', label: 'Description' },
    { type: 'rich', path: 'extra', label: 'Informations complémentaires', help: 'Ravitaillements, barrières horaires, matériel obligatoire…' },
    { type: 'image', path: 'route', label: 'Image du tracé', upload: 'image', help: 'Export image depuis OpenRunner, Visorando…' },
    { type: 'image', path: 'profile', label: 'Image du profil', upload: 'image' },
    { type: 'file', path: 'gpx', label: 'Fichier GPX', upload: 'gpx' },
  ],
  'liens': [
    { type: 'url', path: 'registerUrl', label: 'Lien d’inscription', help: 'Vide : « Les inscriptions ouvriront prochainement » s’affiche à la place du bouton.' },
    { type: 'url', path: 'resultsUrl', label: 'Lien des résultats', help: 'À renseigner après la course. Vide : pas de bouton.' },
    seoGroup,
  ],
  // Pages légales (spec 01, SOC-08)
  'page.mentions-legales': legalForm,
  'page.confidentialite': legalForm,
  // Éléments communs (spec 01)
  'settings': [
    { type: 'text', path: 'eventName', label: 'Nom de l’événement' },
    { type: 'row', fields: [
      { type: 'text', path: 'edition', label: 'Édition', help: 'Ex. « 1re édition »' },
      { type: 'text', path: 'place', label: 'Lieu' },
    ] },
    { type: 'row', fields: [
      { type: 'datetime', path: 'startDate', label: 'Date et heure du premier départ', help: 'Heure de Paris. Utilisée par le compte à rebours.' },
      { type: 'text', path: 'dateLabel', label: 'Date affichée', help: 'Ex. « Samedi 17 avril 2027 »' },
    ] },
    { type: 'email', path: 'email', label: 'E-mail de contact' },
    { type: 'url', path: 'registerUrl', label: 'Lien d’inscription général', help: 'Utilisé par les boutons « S’inscrire » qui n’ont pas de lien propre.' },
    {
      type: 'group',
      label: 'Réseaux sociaux',
      help: 'Vide : le réseau n’est pas affiché.',
      fields: [
        { type: 'url', path: 'socials.facebook', label: 'Facebook' },
        { type: 'url', path: 'socials.instagram', label: 'Instagram' },
        { type: 'url', path: 'socials.strava', label: 'Strava' },
        { type: 'url', path: 'socials.youtube', label: 'YouTube' },
      ],
    },
    {
      type: 'group',
      label: 'Référencement de l’accueil (Google)',
      help: 'Vide : construit à partir du nom de l’événement. Sert aussi aux pages sans référencement propre.',
      fields: [
        { type: 'text', path: 'seo.title', label: 'Titre de l’accueil dans Google' },
        { type: 'textarea', path: 'seo.description', label: 'Description dans Google', rows: 3 },
      ],
    },
  ],
  'header': [
    { type: 'image', path: 'logo', label: 'Logo', upload: 'logo' },
    title('Titre du site'),
    {
      type: 'list',
      path: 'menu',
      label: 'Menu',
      item: { name: 'lien', title: 'label' },
      collapsed: true,
      fields: [
        { type: 'text', path: 'label', label: 'Libellé' },
        {
          type: 'text',
          path: 'target',
          label: 'Destination',
          help: 'Choisissez une section de l’accueil, une page ou une épreuve dans la liste, ou saisissez un lien https://',
          suggestions: internalTargets.map(target => [target, targetLabel(target)] as const),
        },
      ],
    },
    buttonRow('cta', 'Lien du bouton', 'Vide : lien d’inscription général.'),
  ],
  'footer': [
    { type: 'text', path: 'association', label: 'Nom de l’association' },
    { type: 'text', path: 'text', label: 'Texte de bas de page' },
  ],
}

// Champs saisissables d'un formulaire, lignes et groupes dépliés ; ceux d'une
// liste, avec le chemin de son premier élément (« items.0.question »).
export function formInputs(fields: FormField[], prefix = ''): FormInput[] {
  return fields.flatMap((field) => {
    if (field.type === 'row' || field.type === 'group') return formInputs(field.fields, prefix)
    if (field.type === 'list') return formInputs(field.fields, `${prefix}${field.path}.0.`)
    if (field.type === 'note' || field.type === 'raceLinks') return []
    return [{ ...field, path: field.path ? `${prefix}${field.path}` : prefix.slice(0, -1) }]
  })
}

// Chemins des champs et des listes d'une section, pour y rattacher les erreurs.
export function sectionPaths(fields: FormField[]): string[] {
  return fields.flatMap((field) => {
    if (field.type === 'row' || field.type === 'group') return sectionPaths(field.fields)
    if (field.type === 'note' || field.type === 'raceLinks') return []
    return [field.path]
  })
}

// Valeur à un chemin à points ; un chemin vide désigne l'objet lui-même (élément
// de liste qui est une image).
export function getAt(value: unknown, path: string): unknown {
  if (!path) return value
  return path.split('.').reduce<unknown>((node, segment) => (node as Record<string, unknown> | undefined)?.[segment], value)
}

export function setAt(value: Record<string, unknown>, path: string, next: unknown): void {
  if (!path) {
    Object.assign(value, next)
    return
  }
  const segments = path.split('.')
  const last = segments.pop()!
  const parent = segments.reduce<Record<string, unknown>>((node, segment) => node[segment] as Record<string, unknown>, value)
  parent[last] = next
}

interface JsonSchema {
  properties?: Record<string, JsonSchema>
  items?: JsonSchema
  anyOf?: JsonSchema[]
  minLength?: number
  maxLength?: number
  maxItems?: number
}

const jsonSchemas = new Map<BlockKey, JsonSchema>()

function jsonSchema(key: BlockKey): JsonSchema {
  if (!jsonSchemas.has(key)) jsonSchemas.set(key, z.toJSONSchema(blockSchemas[key], { io: 'input' }) as JsonSchema)
  return jsonSchemas.get(key)!
}

// Nœud du schéma JSON d'un bloc à un chemin ; un segment numérique désigne un
// élément de liste.
function schemaAt(key: BlockKey, path: string): JsonSchema | undefined {
  let node: JsonSchema | undefined = jsonSchema(key)
  for (const segment of path.split('.')) node = /^\d+$/.test(segment) ? node?.items : node?.properties?.[segment]
  return node
}

export interface FieldConstraints {
  required: boolean
  maxLength?: number
}

// Longueur maximale (compteur) et caractère obligatoire (astérisque) d'un champ.
// Un lien facultatif (« vide, ou https://… ») n'est pas obligatoire.
export function fieldConstraints(key: BlockKey, path: string): FieldConstraints {
  const node = schemaAt(key, path)
  const variants = node?.anyOf ?? (node ? [node] : [])
  const maxLength = Math.max(...variants.map(variant => variant.maxLength ?? 0))
  const required = variants.length > 0 && variants.every(variant => (variant.minLength ?? 0) > 0)
  return maxLength > 0 ? { required, maxLength } : { required }
}

// Nombre maximal d'éléments d'une liste (EDI-13).
export function listLimit(key: BlockKey, path: string): number | undefined {
  return schemaAt(key, path)?.maxItems
}

// Nouvel élément d'une liste : les valeurs par défaut de son schéma (CNT-30).
export function newListItem(key: BlockKey, path: string): Record<string, unknown> {
  const block = blockSchemas[key].parse({}) as Record<string, unknown>
  setAt(block, path, [{}])
  return (getAt(blockSchemas[key].parse(block), path) as Record<string, unknown>[])[0]!
}

// Monte (-1) ou descend (+1) un élément d'une liste, sans le faire sortir.
export function moveListItem(list: unknown[], index: number, delta: -1 | 1): void {
  const target = index + delta
  if (target < 0 || target >= list.length) return
  list.splice(target, 0, ...list.splice(index, 1))
}

// Ajoute un élément en fin de liste ; renvoie l'élément tel que la liste le
// garde (réactif dans l'éditeur).
export function appendListItem<T>(list: T[], item: T): T {
  list.push(item)
  return list.at(-1)!
}

export function removeListItem(list: unknown[], index: number): void {
  list.splice(index, 1)
}
