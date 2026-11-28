import { randomBytes } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { XMLParser, XMLValidator } from 'fast-xml-parser'
import sharp from 'sharp'
import { FileTooLargeError, maxImageBytes, UnsupportedFileError } from './images'

// Logos, règlement PDF et tracés GPX envoyés depuis l'admin (CNT-20 à CNT-23) :
// type reconnu à son contenu, nom de fichier généré.

const generatedName = () => randomBytes(8).toString('hex')

async function save(uploadsDir: string, folder: string, name: string, data: Buffer | Uint8Array) {
  const dir = join(uploadsDir, folder)
  await mkdir(dir, { recursive: true })
  await writeFile(join(dir, name), data)
  return `/uploads/${folder}/${name}`
}

const logoFormats = new Set(['png', 'webp', 'svg'])
// Hauteur d'affichage des logos : 64 px au plus (partenaires) ; quatre fois plus
// pour les écrans haute densité.
const logoHeight = 256

// CNT-20 : PNG, WebP ou SVG, convertis en WebP (transparence gardée). Un SVG est
// rendu en image : aucun script ni lien externe ne peut subsister.
export async function storeLogo(input: Buffer, uploadsDir: string) {
  if (input.length > maxImageBytes) throw new FileTooLargeError()
  const format = await sharp(input).metadata().then(metadata => metadata.format, () => null)
  if (!format || !logoFormats.has(format)) throw new UnsupportedFileError('Format non accepté : PNG, WebP ou SVG')

  // Densité élevée pour un SVG : rendu net avant la réduction.
  const { data, info } = await sharp(input, format === 'svg' ? { density: 300 } : {})
    .resize({ height: logoHeight, withoutEnlargement: true })
    .webp({ quality: 90, alphaQuality: 100 })
    .toBuffer({ resolveWithObject: true })
  const src = await save(uploadsDir, 'logos', `${generatedName()}.webp`, data)
  return { src, width: info.width, height: info.height }
}

// CNT-21 : règlement en PDF, 10 Mo au plus, reconnu à sa signature.
export async function storePdf(input: Buffer, uploadsDir: string) {
  if (input.length > 10 * 1024 * 1024) throw new FileTooLargeError()
  if (!input.subarray(0, 5).equals(Buffer.from('%PDF-'))) throw new UnsupportedFileError('Format non accepté : PDF')
  return { src: await save(uploadsDir, 'fichiers', `${generatedName()}.pdf`, input), size: input.length }
}

const gpxError = 'Fichier GPX invalide : un XML dont la racine est <gpx> est attendu'

// CNT-22 : tracé GPX, 5 Mo au plus, XML valide dont la racine est <gpx>.
export async function storeGpx(input: Buffer, uploadsDir: string) {
  if (input.length > 5 * 1024 * 1024) throw new FileTooLargeError('Fichier trop lourd : 5 Mo au plus')
  const text = input.toString('utf8')
  if (XMLValidator.validate(text) !== true) throw new UnsupportedFileError(gpxError)
  const roots = Object.keys(new XMLParser({ ignoreDeclaration: true, ignoreAttributes: true }).parse(text))
  if (roots.length !== 1 || roots[0] !== 'gpx') throw new UnsupportedFileError(gpxError)
  return { src: await save(uploadsDir, 'fichiers', `${generatedName()}.gpx`, input), size: input.length }
}
