import { z } from 'zod'
import { blockSchemas, type BlockKey } from './blocks'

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
}

export interface ToggleField extends BaseInput {
  type: 'toggle'
}

export interface SelectField extends BaseInput {
  type: 'select'
  options: readonly (readonly [value: string, label: string])[]
}

export type FormInput = InputField | ToggleField | SelectField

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

export type FormField = FormInput | RowField | GroupField

const title = (label = 'Titre'): InputField => ({ type: 'text', path: 'title', label })

export const sectionForms: Record<string, FormField[]> = {
  'home.presentation': [title()],
  'home.epreuves': [title()],
  'home.galerie': [title()],
  'home.benevoles': [title()],
  'home.partenaires': [title()],
  'home.contact': [title()],
  'infos.page': [title('Titre de la page')],
  'infos.pratiques': [title()],
  'infos.faq': [title()],
  'general': [{ type: 'text', path: 'name', label: 'Nom de l’épreuve' }],
  'page.mentions-legales': [title()],
  'page.confidentialite': [title()],
  'settings': [{ type: 'text', path: 'eventName', label: 'Nom de l’événement' }],
  'header': [title('Titre du site')],
  'footer': [{ type: 'text', path: 'association', label: 'Nom de l’association' }],
}

// Champs saisissables d'un formulaire, lignes et groupes dépliés.
export function formInputs(fields: FormField[]): FormInput[] {
  return fields.flatMap(field => field.type === 'row' || field.type === 'group' ? formInputs(field.fields) : [field])
}

export function getAt(value: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, segment) => (node as Record<string, unknown> | undefined)?.[segment], value)
}

export function setAt(value: Record<string, unknown>, path: string, next: unknown): void {
  const segments = path.split('.')
  const last = segments.pop()!
  const parent = segments.reduce<Record<string, unknown>>((node, segment) => node[segment] as Record<string, unknown>, value)
  parent[last] = next
}

interface JsonSchema {
  properties?: Record<string, JsonSchema>
  anyOf?: JsonSchema[]
  minLength?: number
  maxLength?: number
}

const jsonSchemas = new Map<BlockKey, JsonSchema>()

function jsonSchema(key: BlockKey): JsonSchema {
  if (!jsonSchemas.has(key)) jsonSchemas.set(key, z.toJSONSchema(blockSchemas[key], { io: 'input' }) as JsonSchema)
  return jsonSchemas.get(key)!
}

export interface FieldConstraints {
  required: boolean
  maxLength?: number
}

// Longueur maximale (compteur) et caractère obligatoire (astérisque) d'un champ.
// Un lien facultatif (« vide, ou https://… ») n'est pas obligatoire.
export function fieldConstraints(key: BlockKey, path: string): FieldConstraints {
  let node: JsonSchema | undefined = jsonSchema(key)
  for (const segment of path.split('.')) node = node?.properties?.[segment]
  const variants = node?.anyOf ?? (node ? [node] : [])
  const maxLength = Math.max(...variants.map(variant => variant.maxLength ?? 0))
  const required = variants.length > 0 && variants.every(variant => (variant.minLength ?? 0) > 0)
  return maxLength > 0 ? { required, maxLength } : { required }
}
