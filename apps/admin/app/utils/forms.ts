// Champs du formulaire de chaque section de l'éditeur (EDI-10), par identifiant
// de section (packages/shared/shared/content/pages.ts). Chemin : champ du bloc.
export interface TextField {
  type: 'text'
  path: string
  label: string
}

export type FormField = TextField

const title = (label = 'Titre'): TextField => ({ type: 'text', path: 'title', label })

export const sectionFields: Record<string, FormField[]> = {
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
