import { z } from 'zod'

const credentials = z.object({ email: z.string().max(254), password: z.string().max(200) })

// Connexion d'un éditeur (AUT-05, AUT-06, AUT-07). Derrière Caddy, l'adresse du
// visiteur arrive dans X-Forwarded-For, que Caddy réécrit.
export default defineEventHandler(async (event) => {
  const { email, password } = await readValidatedBody(event, credentials.parse)
  const keys = [`ip:${getRequestIP(event, { xForwardedFor: true }) ?? 'inconnue'}`, `email:${email.trim().toLowerCase()}`]
  if (loginLimiter.blockedUntil(keys, Date.now())) {
    throw createError({ statusCode: 429, message: 'Trop de tentatives. Réessayez dans 15 minutes.' })
  }

  const user = await authenticate(useRuntimeConfig(event).databasePath, email, password)
  if (!user) {
    loginLimiter.fail(keys, Date.now())
    throw createError({ statusCode: 401, message: 'E-mail ou mot de passe incorrect' })
  }

  loginLimiter.succeed(keys)
  await replaceUserSession(event, {
    user: { id: user.id, name: user.name, email: user.email },
    mustChangePassword: user.mustChangePassword,
    secure: { sessionVersion: user.sessionVersion },
  })
  return { mustChangePassword: user.mustChangePassword }
})
