import { eq, sql } from 'drizzle-orm'
import { users } from '../../../../packages/shared/server/database/schema'
import { openWritableDatabase } from '../../../../packages/shared/server/utils/database'
import { hashPassword, verifyPassword } from './password'

// Vérification des identifiants (AUT-05) : null en cas d'échec, sans dire si
// l'e-mail existe. Pour un e-mail inconnu, un hash est tout de même vérifié, pour
// que la durée de la réponse ne le trahisse pas.

export interface AuthenticatedUser {
  id: number
  name: string
  email: string
  sessionVersion: number
  mustChangePassword: boolean
}

let dummyHash: Promise<string> | undefined

export async function authenticate(path: string, email: string, password: string): Promise<AuthenticatedUser | null> {
  const user = openWritableDatabase(path).select().from(users).where(eq(users.email, email.trim().toLowerCase())).get()
  if (!user || !user.active) {
    dummyHash ??= hashPassword('mot-de-passe-factice-pour-le-temps-de-reponse')
    await verifyPassword(await dummyHash, password)
    return null
  }
  if (!await verifyPassword(user.passwordHash, password)) return null
  return { id: user.id, name: user.name, email: user.email, sessionVersion: user.sessionVersion, mustChangePassword: user.mustChangePassword }
}

// Déconnexion (AUT-08) : le cookie scellé ne peut pas être révoqué seul ; la
// version de session de l'éditeur change, ce qui rend caduques toutes ses
// sessions, y compris une copie du cookie (vérifiée par la protection des routes).
export function endSessions(path: string, userId: number) {
  openWritableDatabase(path).update(users).set({ sessionVersion: sql`${users.sessionVersion} + 1` }).where(eq(users.id, userId)).run()
}
