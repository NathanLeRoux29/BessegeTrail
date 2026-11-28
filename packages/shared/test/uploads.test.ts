import { describe, expect, it } from 'vitest'
import { resolveUploadPath, uploadContentType } from '../server/utils/uploads'

describe('fichiers envoyés', () => {
  it('le chemin demandé reste dans le dossier des fichiers envoyés', () => {
    expect(resolveUploadPath('/uploads', 'images/a1b2-960.webp')).toBe('/uploads/images/a1b2-960.webp')
    expect(resolveUploadPath('/uploads', '../data/bessege.sqlite')).toBeNull()
    expect(resolveUploadPath('/uploads', 'images/../../etc/passwd')).toBeNull()
    expect(resolveUploadPath('/uploads', '/etc/passwd')).toBeNull()
    expect(resolveUploadPath('/uploads', '')).toBeNull()
  })

  it('seuls les types prévus sont servis, avec leur type MIME', () => {
    expect(uploadContentType('a-960.webp')).toBe('image/webp')
    expect(uploadContentType('logo.svg')).toBe('image/svg+xml')
    expect(uploadContentType('reglement.pdf')).toBe('application/pdf')
    expect(uploadContentType('trace.gpx')).toBe('application/gpx+xml')
    expect(uploadContentType('page.html')).toBeNull()
  })
})
