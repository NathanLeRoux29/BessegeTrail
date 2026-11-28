import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'
import { authenticate } from '../server/utils/auth'
import { createLoginLimiter } from '../server/utils/login-limiter'
import { createUser, disableUser } from '../server/utils/users'

const minute = 60_000

describe('createLoginLimiter', () => {
  it('AUT-06 : après 5 échecs en 15 minutes, les tentatives sont bloquées 15 minutes', () => {
    const limiter = createLoginLimiter()
    for (let i = 0; i < 4; i++) limiter.fail(['ip:1.2.3.4'], i * minute)

    expect(limiter.blockedUntil(['ip:1.2.3.4'], 4 * minute)).toBeNull()
    limiter.fail(['ip:1.2.3.4'], 4 * minute)
    expect(limiter.blockedUntil(['ip:1.2.3.4'], 5 * minute)).toBe(19 * minute)
    expect(limiter.blockedUntil(['ip:1.2.3.4'], 19 * minute)).toBeNull()
  })

  it('AUT-06 : des échecs plus anciens que 15 minutes ne comptent plus', () => {
    const limiter = createLoginLimiter()
    for (let i = 0; i < 4; i++) limiter.fail(['email:a@b.fr'], 0)
    limiter.fail(['email:a@b.fr'], 16 * minute)

    expect(limiter.blockedUntil(['email:a@b.fr'], 16 * minute)).toBeNull()
  })

  it('AUT-06 : le blocage vaut pour la même adresse IP ou le même e-mail', () => {
    const limiter = createLoginLimiter()
    for (let i = 0; i < 5; i++) limiter.fail(['ip:1.2.3.4', 'email:a@b.fr'], 0)

    expect(limiter.blockedUntil(['ip:9.9.9.9', 'email:a@b.fr'], minute)).not.toBeNull()
    expect(limiter.blockedUntil(['ip:1.2.3.4', 'email:c@d.fr'], minute)).not.toBeNull()
    expect(limiter.blockedUntil(['ip:9.9.9.9', 'email:c@d.fr'], minute)).toBeNull()
  })

  it('AUT-06 : une connexion réussie efface les échecs de l’e-mail', () => {
    const limiter = createLoginLimiter()
    for (let i = 0; i < 4; i++) limiter.fail(['email:a@b.fr'], 0)
    limiter.succeed(['email:a@b.fr'])
    limiter.fail(['email:a@b.fr'], 0)

    expect(limiter.blockedUntil(['email:a@b.fr'], 0)).toBeNull()
  })
})

describe('authenticate', () => {
  const migrationsFolder = fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url))
  let dir: string
  let path: string
  let password: string

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'bessege-auth-'))
    path = join(dir, 'bessege.sqlite')
    prepareDatabase(path, readMigrationFiles({ migrationsFolder }))
    password = (await createUser(path, { email: 'marie@trail-besseges.fr', name: 'Marie' })).temporaryPassword
  })

  afterEach(() => rmSync(dir, { recursive: true, force: true }))

  it('AUT-05 : le bon mot de passe ouvre une session pour l’éditeur', async () => {
    expect(await authenticate(path, ' Marie@Trail-Besseges.fr ', password)).toMatchObject({
      email: 'marie@trail-besseges.fr',
      name: 'Marie',
      sessionVersion: 0,
      mustChangePassword: true,
    })
  })

  it('AUT-05 : un mauvais mot de passe, un e-mail inconnu ou invalide échouent pareil', async () => {
    expect(await authenticate(path, 'marie@trail-besseges.fr', 'mauvais-mot-de-passe')).toBeNull()
    expect(await authenticate(path, 'inconnu@trail-besseges.fr', password)).toBeNull()
    expect(await authenticate(path, 'pas-une-adresse', password)).toBeNull()
  })

  it('AUT-02 : un compte désactivé ne peut plus se connecter', async () => {
    await disableUser(path, 'marie@trail-besseges.fr')

    expect(await authenticate(path, 'marie@trail-besseges.fr', password)).toBeNull()
  })

  it('AUT-08 : la déconnexion invalide les sessions de l’éditeur', async () => {
    const { endSessions } = await import('../server/utils/auth')
    const user = await authenticate(path, 'marie@trail-besseges.fr', password)
    endSessions(path, user!.id)

    const db = new DatabaseSync(path, { readOnly: true })
    expect(db.prepare('SELECT session_version FROM users WHERE id = ?').get(user!.id)).toEqual({ session_version: 1 })
    db.close()
  })
})
