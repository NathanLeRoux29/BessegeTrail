// Envoi d'un fichier à l'admin (/api/uploads/[type]), avec sa progression
// (EDI-14) : XMLHttpRequest, car fetch ne suit pas l'envoi.
export function uploadFile(kind: string, file: File, onProgress: (percent: number) => void): Promise<Record<string, unknown>> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', `/api/uploads/${kind}`)
    request.responseType = 'json'
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(Math.round(event.loaded / event.total * 100))
    }
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) resolve(request.response)
      else reject(new Error(request.response?.message ?? 'L’envoi a échoué. Réessayez.'))
    }
    request.onerror = () => reject(new Error('L’envoi a échoué : vérifiez la connexion, puis réessayez.'))
    const body = new FormData()
    body.append('file', file)
    request.send(body)
  })
}
