import { z } from 'zod'

const body = z.object({ name: z.string().max(200) })

// AUT-10 : modification du prénom de l'éditeur connecté.
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const { name } = await readValidatedBody(event, body.parse)
  try {
    const updated = updateName(useRuntimeConfig(event).databasePath, user.id, name)
    await setUserSession(event, { user: { ...user, name: updated } })
    return { name: updated, email: user.email }
  }
  catch (error) {
    throw createError({ statusCode: 400, message: (error as Error).message })
  }
})
