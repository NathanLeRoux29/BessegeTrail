import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'

// Fichiers envoyés (/uploads/…), en lecture seule. Noms générés à l'envoi : un
// fichier ne change jamais, il peut être gardé en cache longtemps.
export default defineEventHandler(async (event) => {
  const path = resolveUploadPath(useRuntimeConfig(event).uploadsDir, getRouterParam(event, 'path') ?? '')
  const type = path && uploadContentType(path)
  const info = path && type ? await stat(path).catch(() => null) : null
  if (!path || !type || !info?.isFile()) throw createError({ statusCode: 404, message: 'Fichier introuvable' })

  setResponseHeaders(event, {
    'Content-Type': type,
    'Content-Length': String(info.size),
    'Cache-Control': 'public, max-age=31536000, immutable',
  })
  return sendStream(event, createReadStream(path))
})
