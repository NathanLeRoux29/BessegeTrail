// Envoi d'une photo (CNT-19, CNT-23) : champ « file » d'un formulaire multipart.
export default defineEventHandler(async (event) => {
  await requireUserSession(event)
  const file = (await readMultipartFormData(event))?.find(part => part.name === 'file')
  if (!file) throw createError({ statusCode: 400, message: 'Aucun fichier envoyé' })
  try {
    return await storeImage(file.data, useRuntimeConfig(event).uploadsDir)
  }
  catch (error) {
    if (error instanceof FileTooLargeError) throw createError({ statusCode: 413, message: error.message })
    if (error instanceof UnsupportedFileError) throw createError({ statusCode: 415, message: error.message })
    throw error
  }
})
