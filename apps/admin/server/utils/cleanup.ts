import { readdirSync, statSync, unlinkSync } from 'node:fs'
import { join, relative } from 'node:path'
import { blocks, pageVersions } from '../../../../packages/shared/server/database/schema'
import { openWritableDatabase } from '../../../../packages/shared/server/utils/database'

// CNT-25 : suppression des fichiers envoyés que plus aucun bloc ne référence
// (version publiée, brouillon ou historique des versions).

// Délai de grâce : un fichier envoyé mais pas encore enregistré dans un brouillon
// n'est référencé nulle part ; il n'est jamais supprimé le jour même.
const grace = 24 * 3600 * 1000

// Clé d'un fichier : son chemin dans le dossier d'envoi ; pour une image, sans la
// largeur, car la valeur ne référence qu'une taille (« -960 ») et les autres vont avec.
function fileKey(file: string): string {
  return file.replace(/^(images\/[^/]+)-\d+\.webp$/, '$1')
}

// Chemins /uploads/… cités dans un contenu.
function collect(value: unknown, keys: Set<string>) {
  if (typeof value === 'string') {
    const match = /^\/uploads\/(.+)$/.exec(value)
    if (match) keys.add(fileKey(match[1]!))
  }
  else if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collect(item, keys)
  }
}

function files(dir: string, root = dir): string[] {
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  }
  catch {
    return []
  }
  return entries.flatMap(entry => entry.isDirectory() ? files(join(dir, entry.name), root) : [relative(root, join(dir, entry.name))])
}

// Renvoie les fichiers supprimés, relatifs au dossier d'envoi.
export function cleanUploads(databasePath: string, uploadsDir: string, now = new Date()): string[] {
  const db = openWritableDatabase(databasePath)
  const referenced = new Set<string>()
  for (const { published, draft } of db.select({ published: blocks.published, draft: blocks.draft }).from(blocks).all()) {
    collect(published, referenced)
    collect(draft, referenced)
  }
  for (const { content } of db.select({ content: pageVersions.blocks }).from(pageVersions).all()) collect(content, referenced)

  const removed: string[] = []
  for (const file of files(uploadsDir)) {
    const full = join(uploadsDir, file)
    if (referenced.has(fileKey(file)) || now.getTime() - statSync(full).mtimeMs < grace) continue
    unlinkSync(full)
    removed.push(file)
  }
  return removed
}
