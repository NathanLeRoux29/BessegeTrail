import { eq, sql } from 'drizzle-orm'
import { users } from '../../../../packages/shared/server/database/schema'
import { openWritableDatabase } from '../../../../packages/shared/server/utils/database'
import { hashPassword, verifyPassword } from './password'

// « Mon compte » (AUT-10) et premier mot de passe (AUT-03).

// Changement de mot de passe, l'ancien étant exigé. La version de session change :
// les autres sessions de l'éditeur tombent (AUT-09) ; la nouvelle version est
// rendue pour réémettre la session en cours.
export async function changePassword(path: string, userId: number, currentPassword: string, newPassword: string): Promise<number> {
  const db = openWritableDatabase(path)
  const user = db.select().from(users).where(eq(users.id, userId)).get()
  if (!user || !await verifyPassword(user.passwordHash, currentPassword)) throw new Error('Mot de passe actuel incorrect')
  if (newPassword === currentPassword) throw new Error('Le nouveau mot de passe doit être différent de l’actuel.')

  const updated = db.update(users)
    .set({ passwordHash: await hashPassword(newPassword), mustChangePassword: false, sessionVersion: sql`${users.sessionVersion} + 1` })
    .where(eq(users.id, userId))
    .returning({ sessionVersion: users.sessionVersion })
    .get()
  return updated!.sessionVersion
}

export function updateName(path: string, userId: number, name: string): string {
  const trimmed = name.trim()
  if (!trimmed) throw new Error('Le prénom est obligatoire')
  if (trimmed.length > 60) throw new Error('Le prénom fait 60 caractères au plus')
  openWritableDatabase(path).update(users).set({ name: trimmed }).where(eq(users.id, userId)).run()
  return trimmed
}

// AUT-03 : routes encore ouvertes tant que le mot de passe temporaire n'est pas
// changé (lecture du compte et changement du mot de passe).
const passwordChangeRoutes = new Set(['GET /api/me', 'POST /api/me/password'])

export function isPasswordChangeRoute(method: string, path: string): boolean {
  return passwordChangeRoutes.has(`${method.toUpperCase()} ${path}`)
}
