import { eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { users } from '../../../../packages/shared/server/database/schema'
import { openWritableDatabase } from '../../../../packages/shared/server/utils/database'
import { generateTemporaryPassword, hashPassword } from './password'

// Comptes éditeurs (AUT-01, AUT-02), gérés par la commande admin-user : il n'y a
// pas de page d'inscription. Un mot de passe temporaire doit être changé à la
// connexion suivante (AUT-03) ; réinitialiser ou désactiver invalide les sessions
// en cours (AUT-09).

const email = z.string().trim().toLowerCase().pipe(z.email('Adresse e-mail invalide'))

function normalizeEmail(value: string): string {
  const result = email.safeParse(value)
  if (!result.success) throw new Error('Adresse e-mail invalide')
  return result.data
}

function findUser(path: string, address: string) {
  const db = openWritableDatabase(path)
  const user = db.select().from(users).where(eq(users.email, normalizeEmail(address))).get()
  if (!user) throw new Error(`Aucun compte pour ${normalizeEmail(address)}`)
  return { db, user }
}

export async function createUser(path: string, input: { email: string, name: string }) {
  const address = normalizeEmail(input.email)
  const name = input.name.trim()
  if (!name) throw new Error('Le prénom est obligatoire')

  const db = openWritableDatabase(path)
  if (db.select().from(users).where(eq(users.email, address)).get()) {
    throw new Error(`Un compte existe déjà pour ${address}`)
  }
  const temporaryPassword = generateTemporaryPassword()
  db.insert(users).values({ email: address, name, passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true }).run()
  return { email: address, temporaryPassword }
}

export async function resetPassword(path: string, address: string) {
  const { db, user } = findUser(path, address)
  const temporaryPassword = generateTemporaryPassword()
  db.update(users)
    .set({ passwordHash: await hashPassword(temporaryPassword), mustChangePassword: true, sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, user.id))
    .run()
  return { email: user.email, temporaryPassword }
}

export async function disableUser(path: string, address: string) {
  const { db, user } = findUser(path, address)
  db.update(users)
    .set({ active: false, sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, user.id))
    .run()
  return { email: user.email }
}
