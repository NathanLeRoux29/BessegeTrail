import { blockKeys, blockSchemas, type BlockKey, type PublishedContent } from './blocks'

// Contenu de l'aperçu de l'éditeur (EDI-04) : le contenu affiché, où les blocs de
// la page en cours d'édition prennent la copie de travail du formulaire, sans
// enregistrer. Chaque bloc est revalidé par son schéma (valeurs par défaut des
// champs absents) ; invalide pendant la saisie, il garde sa dernière version
// valide (EDI-05), l'erreur s'affiche dans le formulaire.
export function previewContent(current: PublishedContent, working: Record<string, unknown>): PublishedContent {
  const content: Record<string, unknown> = { ...current }
  for (const [key, value] of Object.entries(working)) {
    if (!(blockKeys as string[]).includes(key)) continue
    const result = blockSchemas[key as BlockKey].safeParse(value)
    if (result.success) content[key] = result.data
  }
  return content as PublishedContent
}
