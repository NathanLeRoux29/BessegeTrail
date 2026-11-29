// En-têtes de sécurité du site et de l'admin (AUT-14 à AUT-16).
//
// CSP sans 'unsafe-eval'. 'unsafe-inline' reste nécessaire pour les scripts et les
// styles : Nuxt insère sa configuration dans un petit script et les styles des
// composants dans des balises <style>. Tout le reste vient du site lui-même.

export type App = 'site' | 'admin'

// `statsHost` : serveur de statistiques du site (Umami, SOC-26), autorisé pour
// son script et ses envois quand il est configuré.
export function securityHeaders(app: App, statsHost = ''): Record<string, string> {
  const stats = statsHost ? ` ${new URL(statsHost).origin}` : ''
  const csp = [
    'default-src \'self\'',
    `script-src 'self' 'unsafe-inline'${stats}`,
    'style-src \'self\' \'unsafe-inline\'',
    // blob: : aperçu dans l'admin d'une image choisie avant son envoi.
    `img-src 'self' data:${app === 'admin' ? ' blob:' : ''}`,
    'font-src \'self\'',
    `connect-src 'self'${stats}`,
    // AUT-15 : affichage seulement dans un cadre de la même origine (aperçu).
    'frame-ancestors \'self\'',
    'object-src \'none\'',
    'base-uri \'self\'',
    'form-action \'self\'',
  ].join('; ')

  return {
    // Un an, sans includeSubDomains : ne pas imposer HTTPS aux autres sous-domaines.
    'Strict-Transport-Security': 'max-age=31536000',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Content-Security-Policy': csp,
    // AUT-16 : le back-office n'a rien à faire dans un moteur de recherche.
    ...(app === 'admin' ? { 'X-Robots-Tag': 'noindex, nofollow' } : {}),
  }
}
