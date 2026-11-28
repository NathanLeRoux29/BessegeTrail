import { randomBytes } from 'node:crypto'
import { mkdir } from 'node:fs/promises'
import { join } from 'node:path'
import sharp from 'sharp'

// Envoi d'une photo (CNT-19, CNT-23) : JPEG, PNG ou WebP de 10 Mo au plus, reconnu
// à son contenu ; converti en WebP en 480, 960 et 1600 px de large, sans
// agrandissement ni métadonnées (EXIF, position GPS) ; nom de fichier généré.

export const maxImageBytes = 10 * 1024 * 1024
const widths = [480, 960, 1600] as const
const acceptedFormats = new Set(['jpeg', 'png', 'webp'])

export class FileTooLargeError extends Error {
  constructor(message = 'Fichier trop lourd : 10 Mo au plus') {
    super(message)
  }
}

export class UnsupportedFileError extends Error {
  constructor(message = 'Format non accepté : JPEG, PNG ou WebP') {
    super(message)
  }
}

export interface StoredImage {
  // Version 960 (les deux autres s'en déduisent), servie sous /uploads/images.
  src: string
  // Dimensions de la plus grande version (attributs width et height, SOC-12).
  width: number
  height: number
}

export async function storeImage(input: Buffer, uploadsDir: string): Promise<StoredImage> {
  if (input.length > maxImageBytes) throw new FileTooLargeError()
  const format = await sharp(input).metadata().then(metadata => metadata.format, () => null)
  if (!format || !acceptedFormats.has(format)) throw new UnsupportedFileError()

  const dir = join(uploadsDir, 'images')
  await mkdir(dir, { recursive: true })
  const id = randomBytes(8).toString('hex')

  let largest = { width: 0, height: 0 }
  for (const width of widths) {
    // rotate() applique l'orientation EXIF avant que les métadonnées soient retirées
    // (sharp n'en garde aucune par défaut).
    const info = await sharp(input)
      .rotate()
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: 75 })
      .toFile(join(dir, `${id}-${width}.webp`))
    largest = { width: info.width, height: info.height }
  }
  return { src: `/uploads/images/${id}-960.webp`, ...largest }
}
