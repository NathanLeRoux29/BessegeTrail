import { frenchNumber } from './races'

// Taille d'un fichier à télécharger (INF-09), en unités décimales : « 2,4 Mo »,
// « 845 Ko » ; un petit fichier s'affiche « 1 Ko », jamais « 0 ».
export function formatFileSize(bytes: number): string {
  if (bytes < 1_000_000) return `${Math.max(1, Math.round(bytes / 1000))} Ko`
  return `${frenchNumber.format(bytes / 1_000_000)} Mo`
}
