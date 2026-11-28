import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { storeGpx, storeLogo, storePdf } from '../server/utils/files'
import { FileTooLargeError, UnsupportedFileError } from '../server/utils/images'

let uploads: string

beforeEach(() => {
  uploads = mkdtempSync(join(tmpdir(), 'bessege-files-'))
})

afterEach(() => rmSync(uploads, { recursive: true, force: true }))

const file = (src: string) => join(uploads, src.replace(/^\/uploads\//, ''))

describe('storeLogo', () => {
  it('CNT-20 : un SVG avec un script et un lien externe devient une image WebP, sans script ni lien', async () => {
    const svg = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="200" height="80" viewBox="0 0 200 80">
      <script>alert('logo')</script>
      <a xlink:href="https://evil.example"><rect width="200" height="80" fill="#052D1F"/></a>
      <image xlink:href="https://evil.example/pixel.png" width="10" height="10"/>
    </svg>`)

    const stored = await storeLogo(svg, uploads)

    expect(stored.src).toMatch(/^\/uploads\/logos\/[a-z0-9]+\.webp$/)
    const output = readFileSync(file(stored.src))
    expect((await sharp(output).metadata()).format).toBe('webp')
    expect(output.toString('latin1')).not.toMatch(/script|evil\.example|<svg/)
    // Rapport 200 × 80 gardé, à l'arrondi près.
    expect(stored.height).toBe(256)
    expect(stored.width).toBeCloseTo(640, -1)
  })

  it('CNT-20 : PNG et WebP sont acceptés, avec leur transparence, en hauteur réduite à 256 px au plus', async () => {
    const png = await sharp({ create: { width: 1200, height: 600, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).png().toBuffer()
    const stored = await storeLogo(png, uploads)

    expect(stored).toMatchObject({ width: 512, height: 256 })
    expect((await sharp(readFileSync(file(stored.src))).metadata()).hasAlpha).toBe(true)
  })

  it('CNT-20 : un petit logo n’est pas agrandi', async () => {
    const png = await sharp({ create: { width: 120, height: 60, channels: 3, background: '#052D1F' } }).png().toBuffer()

    expect(await storeLogo(png, uploads)).toMatchObject({ width: 120, height: 60 })
  })

  it('CNT-20 : un JPEG ou un texte ne sont pas des logos acceptés', async () => {
    const jpeg = await sharp({ create: { width: 100, height: 50, channels: 3, background: '#052D1F' } }).jpeg().toBuffer()

    await expect(storeLogo(jpeg, uploads)).rejects.toThrow('Format non accepté : PNG, WebP ou SVG')
    await expect(storeLogo(Buffer.from('bonjour'), uploads)).rejects.toThrow(UnsupportedFileError)
  })
})

describe('storePdf', () => {
  const pdf = (size: number) => Buffer.concat([Buffer.from('%PDF-1.7\n'), Buffer.alloc(Math.max(0, size - 9), 32)])

  it('CNT-21 : un PDF est enregistré sous un nom généré, avec sa taille', async () => {
    const stored = await storePdf(pdf(2000), uploads)

    expect(stored).toEqual({ src: expect.stringMatching(/^\/uploads\/fichiers\/[a-z0-9]+\.pdf$/), size: 2000 })
    expect(statSync(file(stored.src)).size).toBe(2000)
  })

  it('CNT-21 : un PDF de 11 Mo est refusé', async () => {
    await expect(storePdf(pdf(11 * 1024 * 1024), uploads)).rejects.toThrow(FileTooLargeError)
  })

  it('CNT-23 : un fichier qui n’est pas un PDF est refusé, quelle que soit son extension', async () => {
    await expect(storePdf(Buffer.from('<html>règlement</html>'), uploads)).rejects.toThrow('Format non accepté : PDF')
  })
})

describe('storeGpx', () => {
  const gpx = '<?xml version="1.0" encoding="UTF-8"?>\n<!-- Tracé -->\n<gpx version="1.1" creator="test"><trk><trkseg><trkpt lat="44.3" lon="4.1"/></trkseg></trk></gpx>'

  it('CNT-22 : un GPX valide est enregistré, avec sa taille', async () => {
    const stored = await storeGpx(Buffer.from(gpx), uploads)

    expect(stored).toEqual({ src: expect.stringMatching(/^\/uploads\/fichiers\/[a-z0-9]+\.gpx$/), size: Buffer.byteLength(gpx) })
  })

  it('CNT-22 : un XML invalide ou d’une autre racine est refusé', async () => {
    await expect(storeGpx(Buffer.from('<gpx><trk></gpx>'), uploads)).rejects.toThrow('Fichier GPX invalide')
    await expect(storeGpx(Buffer.from('<?xml version="1.0"?><kml><Document/></kml>'), uploads)).rejects.toThrow('Fichier GPX invalide')
    await expect(storeGpx(Buffer.from('pas du tout du XML'), uploads)).rejects.toThrow(UnsupportedFileError)
  })

  it('CNT-22 : un GPX de plus de 5 Mo est refusé', async () => {
    const big = Buffer.from(`<gpx>${' '.repeat(5 * 1024 * 1024)}</gpx>`)

    await expect(storeGpx(big, uploads)).rejects.toThrow('Fichier trop lourd : 5 Mo au plus')
  })
})
