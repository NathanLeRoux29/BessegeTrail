import { readdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterAll, describe, expect, it } from 'vitest'
import { setup, url } from '@nuxt/test-utils/e2e'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'
import { createUser } from '../server/utils/users'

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
    env: { NUXT_DATABASE_PATH: path, NUXT_APP_SECRET: 'secret-de-test-de-l-admin-assez-long-pour-sceller' },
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
})
