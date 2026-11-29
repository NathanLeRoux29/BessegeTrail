import { describe, expect, it } from 'vitest'
import { securityHeaders } from '../server/utils/security-headers'

// Directives d'une Content-Security-Policy, par nom.
function directives(csp: string) {
  return Object.fromEntries(csp.split(';').map(part => part.trim().split(/\s+/)).map(([name, ...values]) => [name, values]))
}

describe('securityHeaders', () => {
  it.each(['site', 'admin'] as const)('AUT-14 : %s envoie HSTS, nosniff, Referrer-Policy et une CSP sans unsafe-eval', (app) => {
    const headers = securityHeaders(app)

    expect(headers['Strict-Transport-Security']).toBe('max-age=31536000')
    expect(headers['X-Content-Type-Options']).toBe('nosniff')
    expect(headers['Referrer-Policy']).toBe('strict-origin-when-cross-origin')
    expect(headers['Content-Security-Policy']).not.toContain('unsafe-eval')
    expect(directives(headers['Content-Security-Policy'])).toMatchObject({
      'default-src': ['\'self\''],
      'object-src': ['\'none\''],
      'base-uri': ['\'self\''],
    })
  })

  it('AUT-15 : l’admin ne s’affiche que dans ses propres cadres (aperçu)', () => {
    expect(directives(securityHeaders('admin')['Content-Security-Policy'])['frame-ancestors']).toEqual(['\'self\''])
  })

  it('AUT-16 : l’admin demande à ne pas être indexé, le site non', () => {
    expect(securityHeaders('admin')['X-Robots-Tag']).toBe('noindex, nofollow')
    expect(securityHeaders('site')['X-Robots-Tag']).toBeUndefined()
  })

  it('SOC-26 : le site autorise le serveur de statistiques (script et envoi), seulement s’il est configuré', () => {
    const csp = directives(securityHeaders('site', 'https://stats.trail-besseges.fr/')['Content-Security-Policy'])

    expect(csp['script-src']).toContain('https://stats.trail-besseges.fr')
    expect(csp['connect-src']).toContain('https://stats.trail-besseges.fr')
    expect(directives(securityHeaders('site')['Content-Security-Policy'])['script-src']).toEqual(['\'self\'', '\'unsafe-inline\''])
  })

  it('l’admin peut afficher l’aperçu d’une image choisie avant envoi (blob:)', () => {
    expect(directives(securityHeaders('admin')['Content-Security-Policy'])['img-src']).toContain('blob:')
  })
})
