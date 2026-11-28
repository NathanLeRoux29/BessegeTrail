import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'
import { isAllowedOrigin, isPublicApi, isSessionCurrent, isWriteMethod } from '../server/utils/access'
import { endSessions } from '../server/utils/auth'
import { createUser, disableUser } from '../server/utils/users'

describe('règles d’accès', () => {
  it('AUT-12 : seules la santé, la connexion, la déconnexion et la lecture de session sont publiques', () => {
    expect(['/api/health', '/api/auth/login', '/api/auth/logout', '/api/_auth/session'].every(isPublicApi)).toBe(true)
    expect(['/api/me', '/api/blocks/home.hero', '/api/auth/password', '/api/health/x'].some(isPublicApi)).toBe(false)
  })

  it('AUT-13 : POST, PUT, PATCH et DELETE modifient des données ; GET et HEAD non', () => {
    expect(['POST', 'PUT', 'PATCH', 'DELETE'].every(isWriteMethod)).toBe(true)
    expect(['GET', 'HEAD', 'OPTIONS'].some(isWriteMethod)).toBe(false)
  })

  it('AUT-13 : seule l’origine de l’admin est acceptée ; une origine absente est refusée', () => {
    expect(isAllowedOrigin('https://admin.trail-besseges.fr', 'https://admin.trail-besseges.fr')).toBe(true)
    expect(isAllowedOrigin('https://trail-besseges.fr', 'https://admin.trail-besseges.fr')).toBe(false)
    expect(isAllowedOrigin('https://admin.trail-besseges.fr.evil.example', 'https://admin.trail-besseges.fr')).toBe(false)
    expect(isAllowedOrigin(undefined, 'https://admin.trail-besseges.fr')).toBe(false)
  })
})

describe('isSessionCurrent', () => {
  const migrationsFolder = fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url))
  let dir: string
  let path: string

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'bessege-access-'))
    path = join(dir, 'bessege.sqlite')
    prepareDatabase(path, readMigrationFiles({ migrationsFolder }))
  })

  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('AUT-09 : une session reste valide tant que le compte est actif et sa version inchangée', async () => {
    await createUser(path, { email: 'marie@trail-besseges.fr', name: 'Marie' })

    expect(isSessionCurrent(path, 1, 0)).toBe(true)
    expect(isSessionCurrent(path, 1, 1)).toBe(false)
    expect(isSessionCurrent(path, 99, 0)).toBe(false)
  })

  it('AUT-08 / AUT-09 : après déconnexion ou désactivation, l’ancienne session n’est plus valide', async () => {
    await createUser(path, { email: 'marie@trail-besseges.fr', name: 'Marie' })
    endSessions(path, 1)
    expect(isSessionCurrent(path, 1, 0)).toBe(false)

    await disableUser(path, 'marie@trail-besseges.fr')
    expect(isSessionCurrent(path, 1, 2)).toBe(false)
  })
})
