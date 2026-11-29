import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { describe, expect, it } from 'vitest'
import { fetch, setup } from '@nuxt/test-utils/e2e'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'

// SOC-26 : avec le serveur de statistiques configuré (production), le site charge
// son script et l'autorise dans sa CSP.
const path = join(mkdtempSync(join(tmpdir(), 'bessege-stats-')), 'bessege.sqlite')
prepareDatabase(path, readMigrationFiles({ migrationsFolder: fileURLToPath(new URL('../../../packages/shared/server/database/migrations', import.meta.url)) }))

describe('statistiques de visite', async () => {
  await setup({
    rootDir: fileURLToPath(new URL('..', import.meta.url)),
    env: { NUXT_DATABASE_PATH: path, NUXT_PUBLIC_UMAMI_HOST: 'https://stats.trail-besseges.fr', NUXT_PUBLIC_UMAMI_WEBSITE_ID: '5e1c0f2a' },
  })

  it('SOC-26 : en production, le script Umami est chargé et autorisé par la CSP', async () => {
    const response = await fetch('/')
    const html = await response.text()

    expect(html).toMatch(/<script[^>]+src="https:\/\/stats\.trail-besseges\.fr\/script\.js"[^>]*data-website-id="5e1c0f2a"/)
    expect(response.headers.get('content-security-policy')).toMatch(/script-src [^;]*https:\/\/stats\.trail-besseges\.fr/)
    expect(response.headers.get('set-cookie')).toBeNull()
  })
})
