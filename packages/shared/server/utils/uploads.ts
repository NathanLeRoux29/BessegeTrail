import { isAbsolute, relative, resolve } from 'node:path'

// Fichiers envoyés depuis l'admin (images, logos, PDF, GPX), servis par le site et
// l'admin sous /uploads/… (Caddy peut aussi les servir directement en production).

// Chemin du fichier demandé, ou null s'il sortirait du dossier (« ../ »…).
export function resolveUploadPath(uploadsDir: string, requested: string): string | null {
  if (!requested || isAbsolute(requested)) return null
  const root = resolve(uploadsDir)
  const path = resolve(root, requested)
  const inside = relative(root, path)
  return inside && !inside.startsWith('..') && !isAbsolute(inside) ? path : null
}

const contentTypes: Record<string, string> = {
  webp: 'image/webp',
  svg: 'image/svg+xml',
  png: 'image/png',
  pdf: 'application/pdf',
  gpx: 'application/gpx+xml',
}

// Type MIME d'un fichier envoyé ; null pour un type qui ne devrait pas s'y trouver.
export function uploadContentType(name: string): string | null {
  return contentTypes[name.split('.').at(-1)?.toLowerCase() ?? ''] ?? null
}
