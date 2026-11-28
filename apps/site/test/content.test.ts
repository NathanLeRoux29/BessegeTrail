import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterAll, describe, expect, it } from 'vitest'
import { $fetch, setup, url } from '@nuxt/test-utils/e2e'
import type { PublishedContent } from '../../../packages/shared/shared/content/blocks'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'

// Fichier envoyé depuis l'admin, servi par le site.
const uploadsDir = join(mkdtempSync(join(tmpdir(), 'bessege-site-uploads-')), 'uploads')
mkdirSync(join(uploadsDir, 'images'), { recursive: true })
writeFileSync(join(uploadsDir, 'images', 'a1b2c3-960.webp'), 'RIFF....WEBP')

// Base créée comme le fait l'admin, avec un bloc publié qui a aussi un brouillon.
const dir = mkdtempSync(join(tmpdir(), 'bessege-site-'))
const path = join(dir, 'bessege.sqlite')
const migrationsFolder = fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url))
prepareDatabase(path, readMigrationFiles({ migrationsFolder }))

function write(sql: string, ...params: string[]) {
  const db = new DatabaseSync(path)
  db.prepare(sql).run(...params)
  db.close()
}

// Une bannière : image de partage par défaut des pages (SOC-22).
write('INSERT INTO blocks (key, published) VALUES (?, ?)', 'home.hero', JSON.stringify({ image: { src: '/demo/images/banniere-960.webp' } }))
// Une épreuve visible et une masquée ; les autres, absentes, sont masquées par défaut.
write('INSERT INTO blocks (key, published) VALUES (?, ?)', 'race.trail-40', JSON.stringify({ visible: true }))
write('INSERT INTO blocks (key, published) VALUES (?, ?)', 'race.trail-13', JSON.stringify({ visible: false }))
write('INSERT INTO blocks (key, published, draft) VALUES (?, ?, ?)', 'home.contact',
  JSON.stringify({ visible: true, title: 'Écrivez-nous' }),
  JSON.stringify({ visible: true, title: 'Brouillon non publié' }))

describe('site avec une base', async () => {
  await setup({ rootDir: fileURLToPath(new URL('..', import.meta.url)), env: { NUXT_DATABASE_PATH: path, NUXT_UPLOADS_DIR: uploadsDir, NUXT_PUBLIC_SITE_URL: 'https://trail-besseges.fr' } })

  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  it('CNT-08 : le site renvoie la version publiée, pas le brouillon', async () => {
    const content = await $fetch<PublishedContent>('/api/content')

    expect(content['home.contact'].title).toBe('Écrivez-nous')
  })

  it('CNT-11 : une publication est servie par le site en moins de 10 secondes', async () => {
    const publishedAt = Date.now()
    write('UPDATE blocks SET published = ?, draft = NULL WHERE key = ?', JSON.stringify({ visible: true, title: 'Nouveau titre' }), 'home.contact')

    let title = ''
    while (title !== 'Nouveau titre' && Date.now() - publishedAt < 10_000) {
      title = (await $fetch<PublishedContent>('/api/content'))['home.contact'].title
    }

    expect(title).toBe('Nouveau titre')
    expect(Date.now() - publishedAt).toBeLessThan(10_000)
  })

  it('SOC-25 : le document a lang="fr"', async () => {
    const html = await $fetch<string>('/')

    expect(html).toMatch(/<html[^>]* lang="fr"/)
  })

  it('EPR-11 : une épreuve masquée renvoie une 404, une épreuve visible s’affiche', async () => {
    expect((await fetch(url('/epreuves/trail-13'))).status).toBe(404)
    expect((await fetch(url('/epreuves/trail-40'))).status).toBe(200)
  })

  it('INF-02 : la page Infos pratiques répond 200 même avec ses deux sections masquées', async () => {
    const response = await fetch(url('/infos-pratiques'))

    expect(response.status).toBe(200)
    expect(await response.text()).toMatch(/<h1[^>]*>\s*Infos pratiques\s*<\/h1>/)
  })

  it.each([['/mentions-legales', 'Mentions légales'], ['/confidentialite', 'Politique de confidentialité']])('SOC-08 : %s répond 200 avec son titre', async (path, title) => {
    const response = await fetch(url(path))

    expect(response.status).toBe(200)
    expect(await response.text()).toContain(title)
  })

  it('SOC-09 : une URL inconnue répond 404, aux couleurs du site, avec un lien vers l’accueil', async () => {
    // Comme un navigateur : sans « Accept: text/html », Nitro répond en JSON.
    const response = await fetch(url('/page-qui-n-existe-pas'), { headers: { accept: 'text/html' } })
    const html = await response.text()

    expect(response.status).toBe(404)
    expect(html).toContain('Page introuvable')
    expect(html).toMatch(/<a[^>]*href="\/"[^>]*>(?:\s|<!--[^>]*-->)*Retour à l’accueil/)
    expect(html).toContain('site-header')
  })

  // Balise <meta> ou <link> par attribut, quel que soit l'ordre des attributs.
  function tag(html: string, attribute: string, value: string, read = 'content') {
    const element = html.match(new RegExp(`<(?:meta|link)[^>]*${attribute}="${value}"[^>]*>`))?.[0] ?? ''
    return element.match(new RegExp(`${read}="([^"]*)"`))?.[1]
  }

  it.each([
    ['/', 'https://trail-besseges.fr/'],
    ['/epreuves/trail-40', 'https://trail-besseges.fr/epreuves/trail-40'],
    ['/mentions-legales', 'https://trail-besseges.fr/mentions-legales'],
  ])('SOC-21 / SOC-22 : %s a son titre, sa description, ses balises Open Graph et son URL canonique', async (path, pageUrl) => {
    const html = await $fetch<string>(path)

    expect(html).toMatch(/<title>[^<]+<\/title>/)
    expect(tag(html, 'name', 'description')).toBeTruthy()
    expect(tag(html, 'property', 'og:title')).toBeTruthy()
    expect(tag(html, 'property', 'og:description')).toBeTruthy()
    expect(tag(html, 'property', 'og:image')).toBe('https://trail-besseges.fr/demo/images/banniere-1600.webp')
    expect(tag(html, 'property', 'og:url')).toBe(pageUrl)
    expect(tag(html, 'rel', 'canonical', 'href')).toBe(pageUrl)
  })

  it('SOC-23 / EPR-11 : /sitemap.xml liste les pages publiques, sans les épreuves masquées', async () => {
    const response = await fetch(url('/sitemap.xml'))
    const xml = await response.text()

    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toContain('xml')
    expect(xml).toContain('<loc>https://trail-besseges.fr/epreuves/trail-40</loc>')
    expect(xml).not.toContain('trail-13')
  })

  it('SOC-23 : /robots.txt autorise l’indexation et référence le sitemap', async () => {
    const response = await fetch(url('/robots.txt'))

    expect(response.headers.get('content-type')).toContain('text/plain')
    expect(await response.text()).toContain('Sitemap: https://trail-besseges.fr/sitemap.xml')
  })

  // Données JSON-LD d'une page, par type.
  async function jsonLd(path: string) {
    const html = await $fetch<string>(path)
    return [...html.matchAll(/<script type="application\/ld\+json"[^>]*>([^<]*)<\/script>/g)].map(match => JSON.parse(match[1]!))
  }

  it('SOC-24 : l’accueil contient le SportsEvent de l’événement', async () => {
    expect((await jsonLd('/')).map(data => data['@type'])).toContain('SportsEvent')
  })

  it('EPR-13 : une page d’épreuve contient son SportsEvent, rattaché à l’événement', async () => {
    const race = (await jsonLd('/epreuves/trail-40')).find(data => data['@type'] === 'SportsEvent')

    expect(race?.superEvent).toMatchObject({ '@type': 'SportsEvent', 'url': 'https://trail-besseges.fr/' })
  })

  it('AUT-14 : le site envoie HSTS, nosniff, Referrer-Policy et une CSP sans unsafe-eval', async () => {
    const response = await fetch(url('/'))

    expect(response.headers.get('strict-transport-security')).toBe('max-age=31536000')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
    expect(response.headers.get('content-security-policy')).toMatch(/default-src 'self'/)
    expect(response.headers.get('content-security-policy')).not.toContain('unsafe-eval')
    expect(response.headers.get('x-robots-tag')).toBeNull()
  })

  it.each(['/', '/api/content', '/api/auth/login', '/api/upload', '/mentions-legales'])('AUT-17 : POST %s sur le site renvoie 404 ou 405', async (path) => {
    const response = await fetch(url(path), { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })

    expect([404, 405]).toContain(response.status)
  })

  it('le site sert les fichiers envoyés depuis l’admin, sans sortir de leur dossier', async () => {
    const image = await fetch(url('/uploads/images/a1b2c3-960.webp'))
    expect(image.status).toBe(200)
    expect(image.headers.get('content-type')).toBe('image/webp')
    expect(image.headers.get('cache-control')).toContain('immutable')

    expect((await fetch(url('/uploads/images/absente.webp'))).status).toBe(404)
    expect((await fetch(url('/uploads/..%2F..%2Fetc%2Fpasswd'))).status).toBe(404)
  })
})
