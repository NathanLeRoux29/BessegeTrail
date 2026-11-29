import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Compose de production et Caddyfile, validés par Docker Compose et Caddy
// eux-mêmes (DEP-03, DEP-04), avec des valeurs factices.
const root = fileURLToPath(new URL('../..', import.meta.url))
const variables = {
  PROD_VERSION: '1.0.0',
  PREPROD_VERSION: '1.1.0-rc.1',
  ACME_EMAIL: 'dev@example.org',
  PREPROD_USER: 'relecture',
  PREPROD_PASSWORD_HASH: '$2a$14$Zkx19XLiW6VYouLHR5NmfOFU0z2GTNmpkT/5qqR7hx4IjWJPDhjvG',
  PROD_APP_SECRET: 'x'.repeat(32),
  PREPROD_APP_SECRET: 'y'.repeat(32),
  UMAMI_DB_PASSWORD: 'secret',
  UMAMI_DATABASE_URL: 'postgresql://umami:secret@umami-db:5432/umami',
  UMAMI_APP_SECRET: 'secret',
  UMAMI_USERNAME: 'admin',
  UMAMI_PASSWORD: 'secret',
  UMAMI_WEBSITE_ID: '00000000-0000-0000-0000-000000000000',
}

function compose(env: Record<string, string>) {
  return spawnSync('docker', ['compose', '--file', 'docker/compose.prod.yaml', 'config', '--quiet'], { cwd: root, env: { PATH: process.env.PATH!, ...env }, encoding: 'utf8' })
}

describe('production', () => {
  it('DEP-03 : le Compose de production est valide', () => {
    const result = compose(variables)

    expect(result.status, result.stderr).toBe(0)
  })

  it('AUT-18 : sans ses variables (versions, secrets), le Compose refuse de démarrer', () => {
    const { PROD_APP_SECRET: _, ...missing } = variables
    const result = compose(missing)

    expect(result.status).not.toBe(0)
    expect(result.stderr).toContain('PROD_APP_SECRET')
  })

  it('DEP-04 : le Caddyfile est valide', () => {
    const env = Object.entries({ ACME_EMAIL: variables.ACME_EMAIL, PREPROD_USER: variables.PREPROD_USER, PREPROD_PASSWORD_HASH: variables.PREPROD_PASSWORD_HASH }).flatMap(([name, value]) => ['--env', `${name}=${value}`])
    const result = spawnSync('docker', ['run', '--rm', ...env, '--volume', `${root}/docker/Caddyfile:/etc/caddy/Caddyfile:ro`, 'caddy:2.11.9-alpine', 'caddy', 'validate', '--config', '/etc/caddy/Caddyfile', '--adapter', 'caddyfile'], { encoding: 'utf8' })

    expect(result.status, result.stderr).toBe(0)
  }, 120_000)
})
