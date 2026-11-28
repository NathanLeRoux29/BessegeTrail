import { z } from 'zod'

const body = z.object({ revision: z.number().int().nonnegative(), content: z.unknown() })

// Enregistrement du brouillon d'un bloc (CNT-02, CNT-07, CNT-12, CNT-13).
export default defineEventHandler(async (event) => {
  const { user } = await requireUserSession(event)
  const { revision, content } = await readValidatedBody(event, body.parse)
  try {
    return saveDraft(useRuntimeConfig(event).databasePath, getRouterParam(event, 'key') ?? '', content, revision, user.id)
  }
  catch (error) {
    if (error instanceof UnknownBlockError) throw createError({ statusCode: 404, message: error.message })
    if (error instanceof BlockValidationError) throw createError({ statusCode: 422, message: error.message, data: { issues: error.issues } })
    if (error instanceof BlockConflictError) throw createError({ statusCode: 409, message: error.message })
    throw error
  }
})
