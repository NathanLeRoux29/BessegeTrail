import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'
import { changePassword, isPasswordChangeRoute, updateName } from '../server/utils/account'
import { authenticate } from '../server/utils/auth'
import { createUser } from '../server/utils/users'

const migrationsFolder = fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url))
let dir: string
let path: string
let temporaryPassword: string

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'bessege-account-'))
  path = join(dir, 'bessege.sqlite')
  prepareDatabase(path, readMigrationFiles({ migrationsFolder }))
  temporaryPassword = (await createUser(path, { email: 'marie@trail-besseges.fr', name: 'Marie' })).temporaryPassword
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

function user() {
  const db = new DatabaseSync(path, { readOnly: true })
  const row = db.prepare('SELECT name, must_change_password, session_version FROM users WHERE id = 1').get()
  db.close()
  return row
}

describe('changePassword', () => {
  it('AUT-03 / AUT-09 : le nouveau mot de passe remplace le temporaire et invalide les autres sessions', async () => {
    const sessionVersion = await changePassword(path, 1, temporaryPassword, 'mon-nouveau-mot-de-passe')

    expect(sessionVersion).toBe(1)
    expect(user()).toMatchObject({ must_change_password: 0, session_version: 1 })
    expect(await authenticate(path, 'marie@trail-besseges.fr', 'mon-nouveau-mot-de-passe')).not.toBeNull()
    expect(await authenticate(path, 'marie@trail-besseges.fr', temporaryPassword)).toBeNull()
  })

  it('AUT-10 : l’ancien mot de passe est exigé', async () => {
    await expect(changePassword(path, 1, 'mauvais-ancien-mot-de-passe', 'mon-nouveau-mot-de-passe')).rejects.toThrow('Mot de passe actuel incorrect')
    expect(user()).toMatchObject({ must_change_password: 1, session_version: 0 })
  })

  it('AUT-04 : un nouveau mot de passe trop court ou identique à l’ancien est refusé', async () => {
    await expect(changePassword(path, 1, temporaryPassword, 'trop-court')).rejects.toThrow('au moins 12 caractères')
    await expect(changePassword(path, 1, temporaryPassword, temporaryPassword)).rejects.toThrow('différent de l’actuel')
  })
})

describe('updateName', () => {
  it('AUT-10 : le prénom est modifiable, mais pas vide', () => {
    updateName(path, 1, '  Marie-Anne ')
    expect(user()).toMatchObject({ name: 'Marie-Anne' })

    expect(() => updateName(path, 1, '   ')).toThrow('Le prénom est obligatoire')
    expect(() => updateName(path, 1, 'x'.repeat(61))).toThrow('60 caractères au plus')
  })
})

describe('isPasswordChangeRoute', () => {
  it('AUT-03 : avant de changer le mot de passe temporaire, seules ces routes restent ouvertes', () => {
    expect(isPasswordChangeRoute('GET', '/api/me')).toBe(true)
    expect(isPasswordChangeRoute('post', '/api/me/password')).toBe(true)
    expect(isPasswordChangeRoute('PUT', '/api/me')).toBe(false)
    expect(isPasswordChangeRoute('GET', '/api/blocks/home.hero')).toBe(false)
  })
})
