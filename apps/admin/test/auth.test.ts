import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterAll, describe, expect, it } from 'vitest'
import { setup, url } from '@nuxt/test-utils/e2e'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'
import { createUser } from '../server/utils/users'

// Admin construit et démarré sur une base qui contient un compte éditeur. Toutes
// les requêtes viennent de la même adresse IP : les cas sont ordonnés pour compter
// les échecs (AUT-06).
const dir = mkdtempSync(join(tmpdir(), 'bessege-admin-auth-'))
const path = join(dir, 'bessege.sqlite')
const migrationsFolder = fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url))
prepareDatabase(path, readMigrationFiles({ migrationsFolder }))
const { temporaryPassword } = await createUser(path, { email: 'marie@trail-besseges.fr', name: 'Marie' })

function login(email: string, password: string) {
  return fetch(url('/api/auth/login'), {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'origin': url('/').replace(/\/$/, '') },
    body: JSON.stringify({ email, password }),
  })
}

function sessionCookie(response: Response) {
  return response.headers.getSetCookie().find(cookie => cookie.startsWith('bessege-admin='))
}

describe('connexion (admin)', async () => {
  await setup({
    rootDir: fileURLToPath(new URL('..', import.meta.url)),
    env: { NUXT_DATABASE_PATH: path, NUXT_APP_SECRET: 'secret-de-test-de-l-admin-assez-long-pour-sceller' },
  })

  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  let cookie = ''

  it('AUT-07 : la session est un cookie scellé, HttpOnly, Secure, SameSite=Strict, de 7 jours', async () => {
    const response = await login('marie@trail-besseges.fr', temporaryPassword)
    const setCookie = sessionCookie(response) ?? ''

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ mustChangePassword: true })
    expect(setCookie).toMatch(/HttpOnly/i)
    expect(setCookie).toMatch(/Secure/i)
    expect(setCookie).toMatch(/SameSite=Strict/i)
    expect(setCookie).toMatch(/Max-Age=604800/i)
    expect(setCookie).not.toContain('marie@trail-besseges.fr')
    cookie = setCookie.split(';')[0]!
  })

  it('AUT-07 : la session est prolongée à chaque utilisation', async () => {
    const response = await fetch(url('/api/_auth/session'), { headers: { cookie } })

    expect(await response.json()).toMatchObject({ user: { name: 'Marie', email: 'marie@trail-besseges.fr' } })
    expect(sessionCookie(response)).toMatch(/Max-Age=604800/i)
  })

  it('AUT-08 : « Se déconnecter » ferme la session', async () => {
    const response = await fetch(url('/api/auth/logout'), { method: 'POST', headers: { cookie, origin: url('/').replace(/\/$/, '') } })

    expect(response.status).toBe(204)
    expect(sessionCookie(response)).toMatch(/Max-Age=0|Expires=Thu, 01 Jan 1970/i)
  })

  it('AUT-05 : le message d’échec est le même, que l’e-mail existe ou non', async () => {
    const wrongPassword = await login('marie@trail-besseges.fr', 'mauvais-mot-de-passe')
    const unknownEmail = await login('inconnu@trail-besseges.fr', 'mauvais-mot-de-passe')

    expect(wrongPassword.status).toBe(401)
    expect(unknownEmail.status).toBe(401)
    expect((await wrongPassword.json()).message).toBe('E-mail ou mot de passe incorrect')
    expect((await unknownEmail.json()).message).toBe('E-mail ou mot de passe incorrect')
    expect(sessionCookie(wrongPassword)).toBeUndefined()
  })

  it('AUT-06 : la 6e tentative en 15 minutes est bloquée, même avec le bon mot de passe', async () => {
    // 2 échecs au test précédent : 3 de plus pour atteindre 5.
    for (let i = 0; i < 3; i++) expect((await login('marie@trail-besseges.fr', 'mauvais-mot-de-passe')).status).toBe(401)
    const blocked = await login('marie@trail-besseges.fr', temporaryPassword)

    expect(blocked.status).toBe(429)
    expect((await blocked.json()).message).toBe('Trop de tentatives. Réessayez dans 15 minutes.')
  })

  it('AUT-14 / AUT-15 / AUT-16 : l’admin envoie ses en-têtes de sécurité et demande à ne pas être indexé', async () => {
    const response = await fetch(url('/connexion'))

    expect(response.headers.get('strict-transport-security')).toBe('max-age=31536000')
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin')
    expect(response.headers.get('content-security-policy')).toContain('frame-ancestors \'self\'')
    expect(response.headers.get('x-robots-tag')).toBe('noindex, nofollow')
  })
})
