import { z } from 'zod'

const body = z.object({ currentPassword: z.string().max(200), newPassword: z.string().max(200) })

// AUT-03 / AUT-10 : nouveau mot de passe (l'ancien exigé). Les autres sessions
// tombent ; celle-ci est réémise avec la nouvelle version (AUT-09).
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const { currentPassword, newPassword } = await readValidatedBody(event, body.parse)
  let sessionVersion: number
  try {
    sessionVersion = await changePassword(useRuntimeConfig(event).databasePath, user.id, currentPassword, newPassword)
  }
  catch (error) {
    throw createError({ statusCode: 400, message: (error as Error).message })
  }
  await replaceUserSession(event, { user, mustChangePassword: false, secure: { sessionVersion } })
  setResponseStatus(event, 204)
  return null
})
