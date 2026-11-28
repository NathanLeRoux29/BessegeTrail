import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import sharp from 'sharp'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { FileTooLargeError, storeImage, UnsupportedFileError } from '../server/utils/images'

let uploads: string

beforeEach(() => {
  uploads = mkdtempSync(join(tmpdir(), 'bessege-uploads-'))
})

afterEach(() => rmSync(uploads, { recursive: true, force: true }))

// Photo JPEG avec des données EXIF, dont une position GPS.
function photoWithGps(width = 2400, height = 1600) {
  return sharp({ create: { width, height, channels: 3, background: { r: 30, g: 90, b: 60 } } })
    .jpeg()
    .withExif({ IFD0: { Copyright: 'Photographe' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '44/1 17/1 30/1', GPSLongitudeRef: 'E', GPSLongitude: '4/1 5/1 0/1' } })
    .toBuffer()
}

describe('storeImage', () => {
  it('CNT-19 : une photo devient 3 WebP de 480, 960 et 1600 px, sans données EXIF ni GPS', async () => {
    const input = await photoWithGps()
    expect((await sharp(input).metadata()).exif).toBeDefined()

    const stored = await storeImage(input, uploads)

    expect(stored).toMatchObject({ src: expect.stringMatching(/^\/uploads\/images\/[a-z0-9]+-960\.webp$/), width: 1600, height: 1067 })
    const files = readdirSync(join(uploads, 'images'))
    expect(files).toHaveLength(3)
    for (const [suffix, width] of [['480', 480], ['960', 960], ['1600', 1600]] as const) {
      const file = join(uploads, 'images', stored.src.split('/').at(-1)!.replace('-960.webp', `-${suffix}.webp`))
      const metadata = await sharp(readFileSync(file)).metadata()
      expect(metadata).toMatchObject({ format: 'webp', width })
      expect(metadata.exif).toBeUndefined()
    }
  })

  it('CNT-19 : une petite image n’est pas agrandie', async () => {
    const stored = await storeImage(await sharp({ create: { width: 800, height: 600, channels: 3, background: '#556655' } }).png().toBuffer(), uploads)

    expect(stored).toMatchObject({ width: 800, height: 600 })
    const widths = await Promise.all(readdirSync(join(uploads, 'images')).sort().map(async file => (await sharp(join(uploads, 'images', file)).metadata()).width))
    expect(widths.sort((a, b) => a! - b!)).toEqual([480, 800, 800])
  })

  it('CNT-19 : JPEG, PNG et WebP sont acceptés', async () => {
    for (const format of ['jpeg', 'png', 'webp'] as const) {
      const input = await sharp({ create: { width: 600, height: 400, channels: 3, background: '#335544' } }).toFormat(format).toBuffer()
      await expect(storeImage(input, uploads)).resolves.toMatchObject({ width: 600 })
    }
  })

  it('CNT-23 : le type est lu dans le contenu : un texte renommé en .jpg, un GIF ou un SVG sont refusés', async () => {
    await expect(storeImage(Buffer.from('Ceci n’est pas une image'), uploads)).rejects.toThrow(UnsupportedFileError)
    const gif = await sharp({ create: { width: 10, height: 10, channels: 3, background: '#000000' } }).gif().toBuffer()
    await expect(storeImage(gif, uploads)).rejects.toThrow('Format non accepté : JPEG, PNG ou WebP')
    await expect(storeImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), uploads)).rejects.toThrow(UnsupportedFileError)
  })

  it('CNT-19 : une image de plus de 10 Mo est refusée', async () => {
    await expect(storeImage(Buffer.alloc(10 * 1024 * 1024 + 1), uploads)).rejects.toThrow(FileTooLargeError)
  })

  it('CNT-23 : chaque envoi reçoit un nom généré, différent', async () => {
    const input = await photoWithGps(1000, 700)
    const first = await storeImage(input, uploads)
    const second = await storeImage(input, uploads)

    expect(first.src).not.toBe(second.src)
  })
})
