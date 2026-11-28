import { execFileSync, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { prepareDatabase } from '../../../packages/shared/server/utils/database'

// La commande telle qu'elle est livrée : compilée par scripts/build-cli.mjs dans
// .cli/ (comme `pnpm admin:user`, à côté de node_modules pour better-sqlite3),
// lancée avec node sur une base temporaire.
const adminDir = fileURLToPath(new URL('..', import.meta.url))
const dir = mkdtempSync(join(tmpdir(), 'bessege-cli-'))
const path = join(dir, 'bessege.sqlite')
const cli = join(adminDir, '.cli', 'admin-user.mjs')

function run(...args: string[]) {
  return spawnSync('node', [cli, ...args], { encoding: 'utf8', env: { ...process.env, NUXT_DATABASE_PATH: path } })
}

describe('commande admin-user', () => {
  beforeAll(() => {
    prepareDatabase(path, readMigrationFiles({ migrationsFolder: join(adminDir, '../../packages/shared/server/database/migrations') }))
    execFileSync('node', [join(adminDir, 'scripts/build-cli.mjs'), join(adminDir, '.cli')], { stdio: 'pipe' })
  })

  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  it('AUT-01 : create crée le compte et affiche un mot de passe temporaire', () => {
    const result = run('create', '--email', 'marie@trail-besseges.fr', '--name', 'Marie')

    expect(result.status).toBe(0)
    const password = result.stdout.match(/Mot de passe temporaire : (\S+)/)?.[1]
    expect(password?.length).toBeGreaterThanOrEqual(12)
    const db = new DatabaseSync(path, { readOnly: true })
    expect(db.prepare('SELECT name FROM users WHERE email = ?').get('marie@trail-besseges.fr')).toEqual({ name: 'Marie' })
    db.close()
  })

  it('AUT-02 : reset-password affiche un nouveau mot de passe temporaire, disable désactive le compte', () => {
    const reset = run('reset-password', '--email', 'marie@trail-besseges.fr')
    const disable = run('disable', '--email', 'marie@trail-besseges.fr')

    expect(reset.status).toBe(0)
    expect(reset.stdout).toMatch(/Mot de passe temporaire : \S{12,}/)
    expect(disable.status).toBe(0)
    expect(disable.stdout).toContain('Compte désactivé : marie@trail-besseges.fr')
  })

  it('AUT-01 : une commande inconnue ou une erreur sort en échec, avec un message clair', () => {
    const unknown = run('supprimer', '--email', 'marie@trail-besseges.fr')
    const missing = run('reset-password', '--email', 'inconnu@trail-besseges.fr')

    expect(unknown.status).not.toBe(0)
    expect(unknown.stderr).toContain('Usage')
    expect(missing.status).not.toBe(0)
    expect(missing.stderr).toContain('Aucun compte pour inconnu@trail-besseges.fr')
  })
})
