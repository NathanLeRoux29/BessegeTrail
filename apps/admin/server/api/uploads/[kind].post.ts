// Envoi d'un fichier depuis l'admin, champ « file » d'un formulaire multipart :
// photo (CNT-19), logo (CNT-20), règlement PDF (CNT-21) ou tracé GPX (CNT-22).
const stores = { image: storeImage, logo: storeLogo, pdf: storePdf, gpx: storeGpx }

export default defineEventHandler(async (event) => {
  await requireUserSession(event)
  const store = stores[getRouterParam(event, 'kind') as keyof typeof stores]
  if (!store) throw createError({ statusCode: 404, message: 'Type de fichier inconnu' })
  const file = (await readMultipartFormData(event))?.find(part => part.name === 'file')
  if (!file) throw createError({ statusCode: 400, message: 'Aucun fichier envoyé' })
  try {
    return await store(file.data, useRuntimeConfig(event).uploadsDir)
  }
  catch (error) {
    if (error instanceof FileTooLargeError) throw createError({ statusCode: 413, message: error.message })
    if (error instanceof UnsupportedFileError) throw createError({ statusCode: 415, message: error.message })
    throw error
  }
})
