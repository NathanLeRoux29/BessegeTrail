import { z } from 'zod'
import { blockSchemas, type BlockKey } from './blocks'

// Validation d'un bloc par son schéma, avec les mêmes messages dans le
// formulaire de l'éditeur (EDI-11) et à l'enregistrement (CNT-02).

// Messages de validation en français, en plus de ceux des schémas.
z.config(z.locales.fr())

export interface FieldIssue {
  path: string
  message: string
}

// Chaque erreur rattachée au chemin de son champ (« cta.label »).
export function toFieldIssues(error: z.ZodError): FieldIssue[] {
  return error.issues.map(issue => ({ path: issue.path.join('.'), message: issue.message }))
}

// Erreurs d'un bloc, vide s'il est valide.
export function blockIssues(key: BlockKey, content: unknown): FieldIssue[] {
  const result = blockSchemas[key].safeParse(content)
  return result.success ? [] : toFieldIssues(result.error)
}
