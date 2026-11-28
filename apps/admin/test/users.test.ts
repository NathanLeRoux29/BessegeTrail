import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'
import { assertPasswordStrength, generateTemporaryPassword, hashPassword, verifyPassword } from '../server/utils/password'
import { createUser, disableUser, resetPassword } from '../server/utils/users'

const migrationsFolder = fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url))
let dir: string
let path: string

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'bessege-users-'))
  path = join(dir, 'bessege.sqlite')
  prepareDatabase(path, readMigrationFiles({ migrationsFolder }))
})

afterEach(() => rmSync(dir, { recursive: true, force: true }))

function row(email: string) {
  const db = new DatabaseSync(path, { readOnly: true })
  const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as Record<string, unknown> | undefined
  db.close()
  return user
}

describe('mots de passe', () => {
  it('AUT-04 : un mot de passe de 11 caractères est refusé, 12 sont acceptés', () => {
    expect(() => assertPasswordStrength('a'.repeat(11))).toThrow('au moins 12 caractères')
    expect(() => assertPasswordStrength('a'.repeat(12))).not.toThrow()
  })

  it('AUT-04 : le hash scrypt vérifie le bon mot de passe, pas un autre', async () => {
    const hash = await hashPassword('cévennes-2027-trail')

    expect(hash).toMatch(/^\$scrypt\$/)
    expect(hash).not.toContain('cévennes-2027-trail')
    expect(await verifyPassword(hash, 'cévennes-2027-trail')).toBe(true)
    expect(await verifyPassword(hash, 'cévennes-2027-trai')).toBe(false)
  })

  it('AUT-01 : le mot de passe temporaire est aléatoire et respecte la longueur minimale', () => {
    const first = generateTemporaryPassword()

    expect(first.length).toBeGreaterThanOrEqual(12)
    expect(generateTemporaryPassword()).not.toBe(first)
  })
})

describe('comptes éditeurs', () => {
  it('AUT-01 / AUT-04 : création d’un compte, mot de passe temporaire rendu une fois, seul son hash est en base', async () => {
    const { temporaryPassword } = await createUser(path, { email: ' Marie@Trail-Besseges.fr ', name: 'Marie' })

    const user = row('marie@trail-besseges.fr')
    expect(user).toMatchObject({ name: 'Marie', must_change_password: 1, active: 1, session_version: 0 })
    expect(JSON.stringify(user)).not.toContain(temporaryPassword)
    expect(await verifyPassword(String(user?.password_hash), temporaryPassword)).toBe(true)
  })

  it('AUT-01 : une adresse invalide, un prénom vide ou un e-mail déjà pris sont refusés', async () => {
    await createUser(path, { email: 'marie@trail-besseges.fr', name: 'Marie' })

    await expect(createUser(path, { email: 'pas-une-adresse', name: 'Marie' })).rejects.toThrow('Adresse e-mail invalide')
    await expect(createUser(path, { email: 'paul@trail-besseges.fr', name: '  ' })).rejects.toThrow('Le prénom est obligatoire')
    await expect(createUser(path, { email: 'MARIE@trail-besseges.fr', name: 'Marie' })).rejects.toThrow('Un compte existe déjà')
  })

  it('AUT-02 / AUT-09 : réinitialiser un mot de passe en donne un nouveau, temporaire, et invalide les sessions', async () => {
    const { temporaryPassword: first } = await createUser(path, { email: 'marie@trail-besseges.fr', name: 'Marie' })
    const { temporaryPassword } = await resetPassword(path, 'marie@trail-besseges.fr')

    const user = row('marie@trail-besseges.fr')
    expect(temporaryPassword).not.toBe(first)
    expect(await verifyPassword(String(user?.password_hash), temporaryPassword)).toBe(true)
    expect(await verifyPassword(String(user?.password_hash), first)).toBe(false)
    expect(user).toMatchObject({ must_change_password: 1, session_version: 1 })
  })

  it('AUT-02 / AUT-09 : désactiver un compte le bloque et invalide ses sessions', async () => {
    await createUser(path, { email: 'marie@trail-besseges.fr', name: 'Marie' })
    await disableUser(path, 'marie@trail-besseges.fr')

    expect(row('marie@trail-besseges.fr')).toMatchObject({ active: 0, session_version: 1 })
  })

  it('AUT-02 : un compte inconnu est signalé', async () => {
    await expect(resetPassword(path, 'inconnu@trail-besseges.fr')).rejects.toThrow('Aucun compte pour inconnu@trail-besseges.fr')
    await expect(disableUser(path, 'inconnu@trail-besseges.fr')).rejects.toThrow('Aucun compte pour inconnu@trail-besseges.fr')
  })
})
