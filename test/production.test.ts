import { readFileSync } from 'node:fs'
import { parse } from 'yaml'
import { describe, expect, it } from 'vitest'

// Compose de production (DEP-03, CNT-28) et Caddyfile (DEP-04, DEP-05), déployés
// sur le serveur par le workflow de déploiement. Leur validation par Docker et
// Caddy eux-mêmes : docker/test/production.test.ts (pnpm test:docker).

interface Service {
  image: string
  environment?: Record<string, string>
  volumes?: string[]
  depends_on?: Record<string, { condition: string }>
  ports?: string[]
  restart?: string
}

const compose = parse(readFileSync(new URL('../docker/compose.prod.yaml', import.meta.url), 'utf8'), { merge: true }) as { services: Record<string, Service>, volumes: Record<string, unknown> }
const caddyfile = readFileSync(new URL('../docker/Caddyfile', import.meta.url), 'utf8')
const { services } = compose

// Bloc d'un site du Caddyfile, par son adresse.
function site(address: string): string {
  const start = caddyfile.indexOf(`\n${address} {`)
  expect(start, address).toBeGreaterThan(-1)
  let depth = 0
  for (let index = caddyfile.indexOf('{', start); index < caddyfile.length; index++) {
    if (caddyfile[index] === '{') depth++
    if (caddyfile[index] === '}' && --depth === 0) return caddyfile.slice(start, index + 1)
  }
  throw new Error(`Bloc ${address} non fermé`)
}

describe('Compose de production', () => {
  it('DEP-03 : Caddy, site et admin de prod et de préprod, Umami et sa base PostgreSQL', () => {
    expect(Object.keys(services).sort()).toEqual(['admin-preprod', 'admin-prod', 'caddy', 'site-preprod', 'site-prod', 'umami', 'umami-db'])
    for (const service of Object.values(services)) expect(service.restart).toBe('unless-stopped')
  })

  it('DEP-13 : site et admin aux images publiées, à la version de chaque environnement', () => {
    expect(services['site-prod']!.image).toBe('ghcr.io/nathanleroux29/bessege-site:${PROD_VERSION:?}')
    expect(services['admin-prod']!.image).toBe('ghcr.io/nathanleroux29/bessege-admin:${PROD_VERSION:?}')
    expect(services['site-preprod']!.image).toBe('ghcr.io/nathanleroux29/bessege-site:${PREPROD_VERSION:?}')
    expect(services['admin-preprod']!.image).toBe('ghcr.io/nathanleroux29/bessege-admin:${PREPROD_VERSION:?}')
  })

  it('DEP-03 / CNT-28 : chaque environnement a ses volumes persistants ; le site les lit, l’admin y écrit', () => {
    for (const env of ['prod', 'preprod']) {
      expect(services[`admin-${env}`]!.volumes).toEqual([`data-${env}:/data`, `uploads-${env}:/uploads`])
      expect(services[`site-${env}`]!.volumes).toEqual([`data-${env}:/data:ro`, `uploads-${env}:/uploads:ro`])
    }
    expect(Object.keys(compose.volumes).sort()).toEqual(['caddy-config', 'caddy-data', 'data-preprod', 'data-prod', 'umami-db', 'uploads-preprod', 'uploads-prod'])
  })

  it('DEP-15 : le site attend que l’admin (migrations) soit en bonne santé', () => {
    expect(services['site-prod']!.depends_on).toEqual({ 'admin-prod': { condition: 'service_healthy' } })
    expect(services['site-preprod']!.depends_on).toEqual({ 'admin-preprod': { condition: 'service_healthy' } })
  })

  it('AUT-18 : les secrets viennent de l’environnement du serveur, jamais du fichier', () => {
    const secrets = ['NUXT_APP_SECRET', 'NUXT_UMAMI_PASSWORD', 'APP_SECRET', 'POSTGRES_PASSWORD', 'DATABASE_URL']
    for (const service of Object.values(services)) {
      for (const [name, value] of Object.entries(service.environment ?? {})) {
        if (secrets.includes(name)) expect(value, name).toMatch(/\$\{[A-Z_]+:\?\}/)
      }
    }
  })

  it('SOC-26 / DSH-02 : statistiques en production seulement ; santé du site par le réseau Docker', () => {
    expect(services['site-prod']!.environment).toMatchObject({ NUXT_PUBLIC_UMAMI_HOST: 'https://stats.trail-besseges.fr', NUXT_PUBLIC_UMAMI_WEBSITE_ID: '${UMAMI_WEBSITE_ID:?}' })
    expect(services['site-preprod']!.environment).not.toHaveProperty('NUXT_PUBLIC_UMAMI_HOST')
    expect(services['admin-prod']!.environment).toMatchObject({ NUXT_SITE_HEALTH_URL: 'http://site-prod:3000/api/health', NUXT_UMAMI_URL: 'http://umami:3000' })
    expect(services['admin-preprod']!.environment).toMatchObject({ NUXT_SITE_HEALTH_URL: 'http://site-preprod:3000/api/health' })
  })

  it('DEP-04 : seul Caddy est exposé (80 et 443) ; Umami a une version figée', () => {
    expect(services.caddy!.ports).toEqual(['80:80', '443:443', '443:443/udp'])
    for (const [name, service] of Object.entries(services)) if (name !== 'caddy') expect(service.ports, name).toBeUndefined()
    expect(services.umami!.image).toMatch(/^ghcr\.io\/umami-software\/umami:\d+\.\d+\.\d+$/)
    expect(services.caddy!.volumes).toEqual(expect.arrayContaining(['uploads-prod:/srv/uploads/prod:ro', 'uploads-preprod:/srv/uploads/preprod:ro']))
  })
})

describe('Caddyfile', () => {
  it('DEP-04 : chaque domaine mène au bon service ; www redirige vers le domaine principal', () => {
    expect(site('trail-besseges.fr')).toContain('reverse_proxy site-prod:3000')
    expect(site('admin.trail-besseges.fr')).toContain('reverse_proxy admin-prod:3000')
    expect(site('stats.trail-besseges.fr')).toContain('reverse_proxy umami:3000')
    expect(site('preprod.trail-besseges.fr')).toContain('reverse_proxy site-preprod:3000')
    expect(site('admin.preprod.trail-besseges.fr')).toContain('reverse_proxy admin-preprod:3000')
    expect(site('www.trail-besseges.fr')).toContain('redir https://trail-besseges.fr{uri} permanent')
  })

  it('DEP-04 : Caddy sert /uploads directement, depuis le volume de chaque environnement', () => {
    for (const [address, env] of [['trail-besseges.fr', 'prod'], ['admin.trail-besseges.fr', 'prod'], ['preprod.trail-besseges.fr', 'preprod'], ['admin.preprod.trail-besseges.fr', 'preprod']]) {
      expect(site(address!), address).toMatch(new RegExp(`handle_path /uploads/\\* \\{[^}]*root \\* /srv/uploads/${env}[^}]*file_server`))
    }
  })

  it('DEP-04 / DEP-05 : la préprod demande un mot de passe et interdit l’indexation', () => {
    for (const address of ['preprod.trail-besseges.fr', 'admin.preprod.trail-besseges.fr']) {
      expect(site(address), address).toContain('import preprod')
    }
    const preprod = caddyfile.slice(caddyfile.indexOf('(preprod) {'))
    expect(preprod).toMatch(/basic_auth \{\s*\{\$PREPROD_USER\} \{\$PREPROD_PASSWORD_HASH\}\s*\}/)
    expect(preprod).toContain('header X-Robots-Tag "noindex, nofollow"')
    expect(preprod).toContain('respond /robots.txt "User-agent: *\\nDisallow: /" 200')
    expect(site('trail-besseges.fr')).not.toContain('import preprod')
  })
})
