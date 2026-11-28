import { readdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import sharp from 'sharp'
import { afterAll, describe, expect, it } from 'vitest'
import { setup, url } from '@nuxt/test-utils/e2e'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'
import { createUser, disableUser } from '../server/utils/users'

// AUT-12 : chaque route d'API de l'admin (fichiers de server/api), appelée sans
// session, répond 401, sauf les routes publiques. Une nouvelle route est vérifiée
// d'office.
const apiDir = fileURLToPath(new URL('../server/api', import.meta.url))
const publicRoutes = ['GET /api/health', 'POST /api/auth/login', 'POST /api/auth/logout']

function apiRoutes(dir = apiDir): { method: string, path: string }[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = join(dir, entry.name)
    if (entry.isDirectory()) return apiRoutes(file)
    const match = /^(.+?)(?:\.(get|post|put|patch|delete))?\.ts$/.exec(relative(apiDir, file))
    if (!match) return []
    // Paramètre de route ([key]) remplacé par une valeur d'exemple.
    const path = `/api/${match[1]!.replace(/\[\.{0,3}[^\]]+\]/g, 'exemple').replace(/(^|\/)index$/, '')}`
    return [{ method: (match[2] ?? 'get').toUpperCase(), path }]
  })
}

const dir = mkdtempSync(join(tmpdir(), 'bessege-admin-routes-'))
const path = join(dir, 'bessege.sqlite')
prepareDatabase(path, readMigrationFiles({ migrationsFolder: fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url)) }))
const { temporaryPassword } = await createUser(path, { email: 'marie@trail-besseges.fr', name: 'Marie' })

describe('protection de l’admin', async () => {
  await setup({
    rootDir: fileURLToPath(new URL('..', import.meta.url)),
    env: { NUXT_DATABASE_PATH: path, NUXT_UPLOADS_DIR: join(dir, 'uploads'), NUXT_APP_SECRET: 'secret-de-test-de-l-admin-assez-long-pour-sceller' },
  })

  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  const origin = () => url('/').replace(/\/$/, '')

  it('AUT-12 : la liste des routes d’API est lue dans server/api', () => {
    expect(apiRoutes()).toContainEqual({ method: 'GET', path: '/api/me' })
    expect(apiRoutes()).toContainEqual({ method: 'POST', path: '/api/auth/login' })
  })

  it.each(apiRoutes().filter(route => !publicRoutes.includes(`${route.method} ${route.path}`)))('AUT-12 : $method $path répond 401 sans session', async ({ method, path: route }) => {
    const response = await fetch(url(route), { method, headers: { 'origin': origin(), 'content-type': 'application/json' }, body: method === 'GET' ? undefined : '{}' })

    expect(response.status).toBe(401)
  })

  it('AUT-13 : une requête d’écriture d’une autre origine, ou sans origine, est refusée', async () => {
    const body = JSON.stringify({ email: 'marie@trail-besseges.fr', password: temporaryPassword })
    const foreign = await fetch(url('/api/auth/login'), { method: 'POST', headers: { 'origin': 'https://evil.example', 'content-type': 'application/json' }, body })
    const missing = await fetch(url('/api/auth/login'), { method: 'POST', headers: { 'content-type': 'application/json' }, body })

    expect(foreign.status).toBe(403)
    expect(missing.status).toBe(403)
    expect(foreign.headers.getSetCookie()).toEqual([])
  })

  it('AUT-12 / AUT-09 : avec une session valide, /api/me répond ; après déconnexion, l’ancien cookie ne vaut plus rien', async () => {
    const login = await fetch(url('/api/auth/login'), {
      method: 'POST',
      headers: { 'origin': origin(), 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'marie@trail-besseges.fr', password: temporaryPassword }),
    })
    const cookie = login.headers.getSetCookie()[0]!.split(';')[0]!

    const me = await fetch(url('/api/me'), { headers: { cookie } })
    expect(me.status).toBe(200)
    expect(await me.json()).toEqual({ name: 'Marie', email: 'marie@trail-besseges.fr' })

    await fetch(url('/api/auth/logout'), { method: 'POST', headers: { cookie, origin: origin() } })
    expect((await fetch(url('/api/me'), { headers: { cookie } })).status).toBe(401)
  })

  it('AUT-11 : une page de l’admin, sans session, redirige vers la connexion', async () => {
    const response = await fetch(url('/'), { redirect: 'manual', headers: { accept: 'text/html' } })

    expect(response.status).toBe(302)
    expect(response.headers.get('location')).toBe('/connexion')
  })

  // Connexion d'un compte créé ici : cookie de session et mot de passe temporaire.
  async function loginAs(email: string) {
    const { temporaryPassword: password } = await createUser(path, { email, name: 'Paul' })
    const response = await fetch(url('/api/auth/login'), {
      method: 'POST',
      headers: { 'origin': origin(), 'content-type': 'application/json' },
      body: JSON.stringify({ email, password }),
    })
    return { password, cookie: response.headers.getSetCookie()[0]!.split(';')[0]! }
  }

  it('AUT-03 : tant que le mot de passe temporaire n’est pas changé, les autres routes sont refusées', async () => {
    const { cookie } = await loginAs('paul@trail-besseges.fr')

    expect((await fetch(url('/api/me'), { headers: { cookie } })).status).toBe(200)
    expect((await fetch(url('/api/me'), { method: 'PUT', headers: { cookie, 'origin': origin(), 'content-type': 'application/json' }, body: '{"name":"Paolo"}' })).status).toBe(403)
  })

  it('AUT-09 / AUT-10 : changer son mot de passe garde cette session et ferme les autres', async () => {
    const first = await loginAs('jeanne@trail-besseges.fr')
    const second = (await fetch(url('/api/auth/login'), {
      method: 'POST',
      headers: { 'origin': origin(), 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'jeanne@trail-besseges.fr', password: first.password }),
    })).headers.getSetCookie()[0]!.split(';')[0]!

    const change = await fetch(url('/api/me/password'), {
      method: 'POST',
      headers: { 'cookie': first.cookie, 'origin': origin(), 'content-type': 'application/json' },
      body: JSON.stringify({ currentPassword: first.password, newPassword: 'mon-nouveau-mot-de-passe' }),
    })
    expect(change.status).toBe(204)
    const renewed = change.headers.getSetCookie()[0]!.split(';')[0]!

    expect((await fetch(url('/api/me'), { headers: { cookie: renewed } })).status).toBe(200)
    expect((await fetch(url('/api/me'), { headers: { cookie: second } })).status).toBe(401)
    const rename = await fetch(url('/api/me'), { method: 'PUT', headers: { 'cookie': renewed, 'origin': origin(), 'content-type': 'application/json' }, body: '{"name":"Jeanne"}' })
    expect(rename.status).toBe(200)
    expect(await rename.json()).toEqual({ name: 'Jeanne', email: 'jeanne@trail-besseges.fr' })
  })

  it('AUT-09 : désactiver un compte ferme sa session en cours', async () => {
    const { cookie } = await loginAs('luc@trail-besseges.fr')
    await disableUser(path, 'luc@trail-besseges.fr')

    expect((await fetch(url('/api/me'), { headers: { cookie } })).status).toBe(401)
  })

  it('AUT-10 : un ancien mot de passe faux est refusé, avec son message', async () => {
    const { cookie } = await loginAs('lea@trail-besseges.fr')
    const response = await fetch(url('/api/me/password'), {
      method: 'POST',
      headers: { cookie, 'origin': origin(), 'content-type': 'application/json' },
      body: JSON.stringify({ currentPassword: 'mauvais-ancien-mot-de-passe', newPassword: 'mon-nouveau-mot-de-passe' }),
    })

    expect(response.status).toBe(400)
    expect((await response.json()).message).toBe('Mot de passe actuel incorrect')
  })

  it('CNT-02 / CNT-07 / CNT-13 : l’API enregistre un brouillon, refuse un contenu invalide (422) et une version dépassée (409)', async () => {
    const { password, cookie: temporary } = await loginAs('ines@trail-besseges.fr')
    const change = await fetch(url('/api/me/password'), {
      method: 'POST',
      headers: { 'cookie': temporary, 'origin': origin(), 'content-type': 'application/json' },
      body: JSON.stringify({ currentPassword: password, newPassword: 'mon-nouveau-mot-de-passe' }),
    })
    const cookie = change.headers.getSetCookie()[0]!.split(';')[0]!
    const headers = { cookie, 'origin': origin(), 'content-type': 'application/json' }

    const block = await (await fetch(url('/api/blocks/home.contact'), { headers: { cookie } })).json()
    const saved = await fetch(url('/api/blocks/home.contact'), { method: 'PUT', headers, body: JSON.stringify({ revision: block.revision, content: { visible: true, title: 'Écrivez-nous' } }) })
    expect(saved.status).toBe(200)
    expect(await saved.json()).toMatchObject({ revision: block.revision + 1 })

    const invalid = await fetch(url('/api/blocks/home.contact'), { method: 'PUT', headers, body: JSON.stringify({ revision: block.revision + 1, content: { title: '' } }) })
    expect(invalid.status).toBe(422)
    expect((await invalid.json()).data).toEqual({ issues: [{ path: 'title', message: 'Ce champ est obligatoire' }] })

    const stale = await fetch(url('/api/blocks/home.contact'), { method: 'PUT', headers, body: JSON.stringify({ revision: block.revision, content: { visible: true, title: 'Trop tard' } }) })
    expect(stale.status).toBe(409)
    expect((await stale.json()).message).toMatch(/^Ce contenu a été modifié par Paul à \d{1,2} h \d{2}\. Rechargez la page\.$/)

    expect((await fetch(url('/api/blocks/home.inconnu'), { headers: { cookie } })).status).toBe(404)
  })

  it('CNT-09 / CNT-10 : l’API publie les brouillons d’une page, ou les annule', async () => {
    const { password, cookie: temporary } = await loginAs('noe@trail-besseges.fr')
    const change = await fetch(url('/api/me/password'), {
      method: 'POST',
      headers: { 'cookie': temporary, 'origin': origin(), 'content-type': 'application/json' },
      body: JSON.stringify({ currentPassword: password, newPassword: 'mon-nouveau-mot-de-passe' }),
    })
    const cookie = change.headers.getSetCookie()[0]!.split(';')[0]!
    const headers = { cookie, 'origin': origin(), 'content-type': 'application/json' }
    async function draft(key: string, title: string) {
      const block = await (await fetch(url(`/api/blocks/${key}`), { headers: { cookie } })).json()
      await fetch(url(`/api/blocks/${key}`), { method: 'PUT', headers, body: JSON.stringify({ revision: block.revision, content: { ...block.published, title } }) })
    }

    await draft('infos.faq', 'Vos questions')
    const published = await fetch(url('/api/pages/infos-pratiques/publish'), { method: 'POST', headers })
    expect(await published.json()).toEqual({ published: ['infos.faq'] })
    expect(await (await fetch(url('/api/blocks/infos.faq'), { headers: { cookie } })).json()).toMatchObject({ draft: null, published: { title: 'Vos questions' } })

    await draft('infos.faq', 'Brouillon abandonné')
    const cancelled = await fetch(url('/api/pages/infos-pratiques/drafts'), { method: 'DELETE', headers })
    expect(await cancelled.json()).toEqual({ cancelled: ['infos.faq'] })

    expect((await fetch(url('/api/pages/inconnue/publish'), { method: 'POST', headers })).status).toBe(404)
  })

  it('CNT-19 / CNT-23 : l’API reçoit une photo, la sert en WebP, et refuse un texte renommé en .jpg', async () => {
    const { password, cookie: temporary } = await loginAs('alix@trail-besseges.fr')
    const change = await fetch(url('/api/me/password'), {
      method: 'POST',
      headers: { 'cookie': temporary, 'origin': origin(), 'content-type': 'application/json' },
      body: JSON.stringify({ currentPassword: password, newPassword: 'mon-nouveau-mot-de-passe' }),
    })
    const cookie = change.headers.getSetCookie()[0]!.split(';')[0]!
    async function upload(content: Blob, name: string) {
      const form = new FormData()
      form.append('file', content, name)
      return fetch(url('/api/uploads/image'), { method: 'POST', headers: { cookie, origin: origin() }, body: form })
    }

    const photo = await sharp({ create: { width: 1200, height: 800, channels: 3, background: '#335544' } }).jpeg().toBuffer()
    const accepted = await upload(new Blob([new Uint8Array(photo)], { type: 'image/jpeg' }), 'ma-photo.jpg')
    expect(accepted.status).toBe(200)
    const stored = await accepted.json()
    expect(stored).toMatchObject({ width: 1200, height: 800 })
    expect(stored.src).not.toContain('ma-photo')

    const served = await fetch(url(stored.src))
    expect(served.status).toBe(200)
    expect(served.headers.get('content-type')).toBe('image/webp')

    const rejected = await upload(new Blob(['pas une image'], { type: 'image/jpeg' }), 'faux.jpg')
    expect(rejected.status).toBe(415)
    expect((await rejected.json()).message).toBe('Format non accepté : JPEG, PNG ou WebP')

    // CNT-21 : un règlement PDF, servi ensuite par le site et l'admin.
    const form = new FormData()
    form.append('file', new Blob(['%PDF-1.7\nrèglement'], { type: 'application/pdf' }), 'reglement.pdf')
    const pdf = await fetch(url('/api/uploads/pdf'), { method: 'POST', headers: { cookie, origin: origin() }, body: form })
    const { src, size } = await pdf.json()
    expect(size).toBe(Buffer.byteLength('%PDF-1.7\nrèglement'))
    expect((await fetch(url(src))).headers.get('content-type')).toBe('application/pdf')

    expect((await fetch(url('/api/uploads/inconnu'), { method: 'POST', headers: { cookie, origin: origin() }, body: new FormData() })).status).toBe(404)
  })
})
