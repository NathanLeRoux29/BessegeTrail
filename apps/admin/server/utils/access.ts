import { and, eq } from 'drizzle-orm'
import { users } from '../../../../packages/shared/server/database/schema'
import { openWritableDatabase } from '../../../../packages/shared/server/utils/database'

// Règles d'accès à l'admin (AUT-09, AUT-11 à AUT-13).

// Routes d'API accessibles sans session (AUT-12) : santé, connexion, déconnexion,
// et la lecture de session de nuxt-auth-utils (vide sans session).
const publicApi = new Set(['/api/health', '/api/auth/login', '/api/auth/logout', '/api/_auth/session'])

export function isPublicApi(path: string): boolean {
  return publicApi.has(path)
}

const writeMethods = new Set(['POST', 'PUT', 'PATCH', 'DELETE'])

export function isWriteMethod(method: string): boolean {
  return writeMethods.has(method.toUpperCase())
}

// AUT-13 : une requête d'écriture doit venir de l'admin lui-même (en complément de
// SameSite=Strict). Sans en-tête Origin, elle est refusée.
export function isAllowedOrigin(origin: string | undefined, expected: string): boolean {
  return origin === expected
}

// AUT-09 : une session vaut tant que le compte est actif et que sa version n'a pas
// changé (déconnexion, nouveau mot de passe, désactivation).
export function isSessionCurrent(path: string, userId: number, sessionVersion: number): boolean {
  return Boolean(openWritableDatabase(path).select({ id: users.id }).from(users)
    .where(and(eq(users.id, userId), eq(users.active, true), eq(users.sessionVersion, sessionVersion)))
    .get())
}
