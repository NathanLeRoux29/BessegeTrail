// Limitation des tentatives de connexion (AUT-06) : après 5 échecs en 15 minutes
// pour une même adresse IP ou un même e-mail, les tentatives sont bloquées
// 15 minutes. En mémoire : une seule instance de l'admin, 2 ou 3 éditeurs.

interface Options {
  maxFailures?: number
  windowMs?: number
  blockMs?: number
}

export function createLoginLimiter({ maxFailures = 5, windowMs = 15 * 60_000, blockMs = 15 * 60_000 }: Options = {}) {
  // Dates des échecs des 15 dernières minutes, et fin de blocage, par clé
  // (« ip:… », « email:… »).
  const failures = new Map<string, number[]>()
  const blocks = new Map<string, number>()

  return {
    // Fin du blocage si l'une des clés est bloquée, null sinon.
    blockedUntil(keys: string[], now: number): number | null {
      const ends = keys.map(key => blocks.get(key) ?? 0).filter(end => end > now)
      return ends.length ? Math.max(...ends) : null
    },
    fail(keys: string[], now: number) {
      for (const key of keys) {
        const recent = [...(failures.get(key) ?? []).filter(time => now - time < windowMs), now]
        failures.set(key, recent)
        if (recent.length >= maxFailures) {
          blocks.set(key, now + blockMs)
          failures.delete(key)
        }
      }
    },
    succeed(keys: string[]) {
      for (const key of keys) failures.delete(key)
    },
  }
}

// Compteur de l'admin, partagé par toutes les requêtes de connexion.
export const loginLimiter = createLoginLimiter()
