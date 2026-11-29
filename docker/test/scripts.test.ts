import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
// Les tests Docker n'ont pas de dépendances propres : celles du layer.
import { readMigrationFiles } from '../../packages/shared/node_modules/drizzle-orm/migrator.js'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { demoContent } from '../../packages/shared/shared/content/demo'
import { prepareDatabase } from '../../packages/shared/server/utils/database'
import { loadDemoContent } from '../../packages/shared/server/utils/demo'
import { readBlock, saveDraft } from '../../apps/admin/server/utils/blocks'
import { publishPage } from '../../apps/admin/server/utils/publish'
import { createUser } from '../../apps/admin/server/utils/users'

// Scripts du serveur (docker/scripts) et du poste (scripts/), sur des volumes de
// test : sauvegarde (DEP-27, DEP-28, DEP-31), restauration (DEP-17, DEP-29), copie
// vers la préprod (DEP-32, DEP-33), récupération et remise à zéro locales
// (DEP-34). rclone, Compose et SSH sont simulés.
const root = fileURLToPath(new URL('../..', import.meta.url))
const migrations = readMigrationFiles({ migrationsFolder: join(root, 'packages/shared/server/database/migrations') })
const project = 'bessege-scripts-test'
const local = 'bessege-scripts-test-local'
const volumes = ['data-prod', 'uploads-prod', 'data-preprod', 'uploads-preprod'].map(name => `${project}_${name}`).concat([`${local}_data`, `${local}_uploads`])
const tools = 'alpine:3.22'

let work: string
let calls: string

function docker(...args: string[]): string {
  const result = spawnSync('docker', args, { encoding: 'utf8' })
  if (result.status !== 0) throw new Error(`docker ${args.join(' ')} : ${result.stderr}`)
  return result.stdout
}

// Requête SQL sur la base d'un volume (résultat JSON).
function query(volume: string, sql: string): Record<string, unknown>[] {
  const out = docker('run', '--rm', '--volume', `${volume}:/v:ro`, tools, 'sh', '-c', `apk add --no-cache sqlite >/dev/null && sqlite3 -json /v/bessege.sqlite "${sql}"`)
  return out.trim() ? JSON.parse(out) : []
}

function list(volume: string): string[] {
  return docker('run', '--rm', '--volume', `${volume}:/v:ro`, tools, 'sh', '-c', 'cd /v && find . -type f | sort').trim().split('\n').filter(Boolean).map(file => file.slice(2))
}

// Copie un dossier dans un volume (appartenant à node, uid 1000, comme en production).
function fill(volume: string, dir: string) {
  docker('run', '--rm', '--volume', `${volume}:/v`, '--volume', `${dir}:/src:ro`, tools, 'sh', '-c', 'find /v -mindepth 1 -delete; cp -a /src/. /v/ && chown -R 1000:1000 /v')
}

function run(script: string, args: string[] = [], env: Record<string, string> = {}) {
  return spawnSync('bash', [join(root, script), ...args], {
    encoding: 'utf8',
    env: { ...process.env, PATH: `${join(work, 'bin')}:${process.env.PATH}`, BESSEGE_PROJECT: project, BESSEGE_LOCAL_PROJECT: local, BESSEGE_DIR: work, BESSEGE_BACKUPS: join(work, 'backups'), BESSEGE_SERVER: 'deploy@serveur', ...env },
  })
}

// Faux outils : chaque appel est noté ; FAIL_<OUTIL>=1 le fait échouer.
function fake(name: string, body: string) {
  writeFileSync(join(work, 'bin', name), `#!/bin/sh\necho "${name} $*" >> "${calls}"\n${body}\n`)
  chmodSync(join(work, 'bin', name), 0o755)
}

async function database(dir: string, users: { email: string, name: string }[], title: string) {
  mkdirSync(dir, { recursive: true })
  const path = join(dir, 'bessege.sqlite')
  prepareDatabase(path, migrations)
  loadDemoContent(path, demoContent)
  for (const user of users) await createUser(path, user)
  const block = readBlock(path, 'page.confidentialite')
  saveDraft(path, 'page.confidentialite', { ...block.published as object, title }, block.revision, 1)
  publishPage(path, 'confidentialite', 1)
}

beforeAll(async () => {
  work = mkdtempSync(join(tmpdir(), 'bessege-scripts-'))
  calls = join(work, 'appels.log')
  mkdirSync(join(work, 'bin'))
  fake('rclone', '[ -z "$FAIL_RCLONE" ] || exit 1')
  // Compose : seul le vidage de la base Umami produit une sortie.
  fake('docker-compose-test', 'case "$*" in *pg_dump*) echo "-- vidage Umami";; *" up "*) [ -z "$FAIL_UP" ] || exit 1;; esac')
  // SSH : exécute la commande distante sur cette machine, avec les volumes de test.
  fake('ssh', `shift; exec bash "${root}docker/scripts/export-content.sh"`)

  await database(join(work, 'prod'), [{ email: 'lea@trail-besseges.fr', name: 'Léa' }], 'Titre de prod')
  await database(join(work, 'preprod'), [{ email: 'relecture@trail-besseges.fr', name: 'Relecture' }], 'Titre de préprod')
  mkdirSync(join(work, 'prod-uploads/images'), { recursive: true })
  writeFileSync(join(work, 'prod-uploads/images/photo-960.webp'), 'prod')
  mkdirSync(join(work, 'preprod-uploads/images'), { recursive: true })
  writeFileSync(join(work, 'preprod-uploads/images/essai-960.webp'), 'préprod')
  for (const volume of volumes) docker('volume', 'create', volume)
}, 600_000)

beforeEach(() => {
  fill(`${project}_data-prod`, join(work, 'prod'))
  fill(`${project}_uploads-prod`, join(work, 'prod-uploads'))
  fill(`${project}_data-preprod`, join(work, 'preprod'))
  fill(`${project}_uploads-preprod`, join(work, 'preprod-uploads'))
  writeFileSync(calls, '')
}, 120_000)

afterAll(() => {
  spawnSync('docker', ['volume', 'rm', ...volumes])
  rmSync(work, { recursive: true, force: true })
})

const env = { BESSEGE_COMPOSE: 'docker-compose-test' }

describe('sauvegarde', () => {
  it('DEP-31 : avant un déploiement, la base et les fichiers de prod sont sauvegardés sous la version en cours', () => {
    const result = run('docker/scripts/backup.sh', ['1.0.0'], env)

    expect(result.status, result.stderr).toBe(0)
    const backup = join(work, 'backups/1.0.0')
    expect(existsSync(join(backup, 'bessege.sqlite'))).toBe(true)
    expect(spawnSync('tar', ['-tzf', join(backup, 'uploads.tar.gz'), './images/photo-960.webp']).status).toBe(0)
    expect(readFileSync(calls, 'utf8')).not.toContain('rclone')
  })

  it('DEP-27 / DEP-28 : la sauvegarde de la nuit ajoute Umami, part sur le Drive et écrit son résultat pour l’admin', () => {
    const result = run('docker/scripts/backup.sh', ['--nightly'], env)

    expect(result.status, result.stderr).toBe(0)
    const name = `nuit-${new Date().toISOString().slice(0, 10)}`
    expect(readFileSync(join(work, 'backups', name, 'umami.sql.gz')).length).toBeGreaterThan(0)
    expect(readFileSync(calls, 'utf8')).toContain(`rclone copy ${join(work, 'backups', name)} drive:bessege/${name}`)
    expect(readFileSync(calls, 'utf8')).toContain('rclone delete --min-age 30d drive:bessege')
    const status = JSON.parse(docker('run', '--rm', '--volume', `${project}_data-prod:/v:ro`, tools, 'cat', '/v/backup-status.json'))
    expect(status).toEqual({ date: expect.any(String), success: true, lastSuccess: status.date })
  })

  it('DEP-28 : un échec est écrit pour l’admin, avec la date de la dernière réussite', () => {
    run('docker/scripts/backup.sh', ['--nightly'], env)
    const before = JSON.parse(docker('run', '--rm', '--volume', `${project}_data-prod:/v:ro`, tools, 'cat', '/v/backup-status.json'))

    const result = run('docker/scripts/backup.sh', ['--nightly'], { ...env, FAIL_RCLONE: '1' })

    expect(result.status).not.toBe(0)
    const status = JSON.parse(docker('run', '--rm', '--volume', `${project}_data-prod:/v:ro`, tools, 'cat', '/v/backup-status.json'))
    expect(status).toEqual({ date: expect.any(String), success: false, lastSuccess: before.lastSuccess })
  })

  it('DEP-27 : 30 jours de sauvegardes sont gardés sur le serveur', () => {
    for (const [name, days] of [['ancienne', 40], ['recente', 10]] as const) {
      mkdirSync(join(work, 'backups', name), { recursive: true })
      const date = new Date(Date.now() - days * 86_400_000)
      utimesSync(join(work, 'backups', name), date, date)
    }

    run('docker/scripts/backup.sh', ['--nightly'], env)

    expect(existsSync(join(work, 'backups/ancienne'))).toBe(false)
    expect(existsSync(join(work, 'backups/recente'))).toBe(true)
  })
})

describe('restauration', () => {
  it('DEP-17 / DEP-29 : le contenu de prod revient à celui d’une sauvegarde', () => {
    run('docker/scripts/backup.sh', ['1.0.0'], env)
    fill(`${project}_data-prod`, join(work, 'preprod'))
    fill(`${project}_uploads-prod`, join(work, 'preprod-uploads'))

    const result = run('docker/scripts/restore.sh', ['1.0.0'], env)

    expect(result.status, result.stderr).toBe(0)
    expect(query(`${project}_data-prod`, 'select email from users')).toEqual([{ email: 'lea@trail-besseges.fr' }])
    expect(list(`${project}_uploads-prod`)).toEqual(['images/photo-960.webp'])
    expect(readFileSync(calls, 'utf8')).toMatch(/docker-compose-test .*stop site-prod admin-prod[\s\S]*up .*admin-prod[\s\S]*up .*site-prod/)
  })

  it('une sauvegarde inconnue est refusée, sans rien toucher', () => {
    const result = run('docker/scripts/restore.sh', ['9.9.9'], env)

    expect(result.status).not.toBe(0)
    expect(readFileSync(calls, 'utf8')).toBe('')
  })
})

describe('copie de la prod vers la préprod', () => {
  it('DEP-32 : la préprod reçoit le contenu et les fichiers de prod', () => {
    const result = run('docker/scripts/copy-prod-to-preprod.sh', [], env)

    expect(result.status, result.stderr).toBe(0)
    expect(JSON.stringify(query(`${project}_data-preprod`, 'select published from blocks where key = \'page.confidentialite\''))).toContain('Titre de prod')
    expect(list(`${project}_uploads-preprod`)).toEqual(['images/photo-960.webp'])
  })

  it('DEP-33 : la copie retire les comptes de prod ; la préprod garde ses comptes de test', () => {
    run('docker/scripts/copy-prod-to-preprod.sh', [], env)

    expect(query(`${project}_data-preprod`, 'select email from users')).toEqual([{ email: 'relecture@trail-besseges.fr' }])
    expect(query(`${project}_data-preprod`, 'select count(*) as n from blocks where published_by is not null or draft_by is not null')).toEqual([{ n: 0 }])
    expect(query(`${project}_data-prod`, 'select email from users')).toEqual([{ email: 'lea@trail-besseges.fr' }])
  })
})

describe('déploiement et retour arrière', () => {
  beforeEach(() => writeFileSync(join(work, '.env'), 'PROD_VERSION=1.0.0\nPREPROD_VERSION=1.0.0\nPROD_APP_SECRET=secret\n'))

  const versions = () => readFileSync(join(work, '.env'), 'utf8')
  const composeCalls = () => readFileSync(calls, 'utf8').split('\n').filter(line => line.startsWith('docker-compose-test')).map(line => line.replace(/^.*--env-file \S+ /, ''))

  it('DEP-14 / DEP-15 / DEP-31 : la prod est sauvegardée sous la version en cours, puis l’admin et le site de la nouvelle version démarrent', () => {
    const result = run('docker/scripts/deploy.sh', ['prod', '1.1.0'], env)

    expect(result.status, result.stderr).toBe(0)
    expect(existsSync(join(work, 'backups/1.0.0/bessege.sqlite'))).toBe(true)
    expect(versions()).toBe('PROD_VERSION=1.1.0\nPREPROD_VERSION=1.0.0\nPROD_APP_SECRET=secret\n')
    expect(composeCalls()).toEqual([
      'pull admin-prod site-prod',
      'up -d --wait --wait-timeout 60 admin-prod',
      'up -d --wait --wait-timeout 60 site-prod',
    ])
  })

  it('DEP-32 : avant la préprod, son contenu est remplacé par une copie de la prod', () => {
    mkdirSync(join(work, 'backups'), { recursive: true })
    const backups = readdirSync(join(work, 'backups'))

    const result = run('docker/scripts/deploy.sh', ['preprod', '1.1.0-rc.1'], env)

    expect(result.status, result.stderr).toBe(0)
    expect(JSON.stringify(query(`${project}_data-preprod`, 'select published from blocks where key = \'page.confidentialite\''))).toContain('Titre de prod')
    expect(versions()).toContain('PREPROD_VERSION=1.1.0-rc.1')
    expect(readdirSync(join(work, 'backups'))).toEqual(backups)
    expect(composeCalls()).toEqual([
      'stop site-preprod admin-preprod',
      'pull admin-preprod site-preprod',
      'up -d --wait --wait-timeout 60 admin-preprod',
      'up -d --wait --wait-timeout 60 site-preprod',
    ])
  })

  it('DEP-15 : si l’admin ne répond pas dans les 60 secondes, le déploiement échoue', () => {
    const result = run('docker/scripts/deploy.sh', ['prod', '1.1.0'], { ...env, FAIL_UP: '1' })

    expect(result.status).not.toBe(0)
    expect(composeCalls().at(-1)).toBe('up -d --wait --wait-timeout 60 admin-prod')
  })

  it('un environnement ou une version invalide est refusé, sans rien toucher', () => {
    expect(run('docker/scripts/deploy.sh', ['staging', '1.1.0'], env).status).not.toBe(0)
    expect(run('docker/scripts/deploy.sh', ['prod', '1.1.0; rm -rf /'], env).status).not.toBe(0)
    expect(readFileSync(calls, 'utf8')).toBe('')
    expect(versions()).toContain('PROD_VERSION=1.0.0')
  })

  it('DEP-17 : le retour arrière redéploie une version, et restaure si demandé le contenu sauvegardé sous cette version', () => {
    run('docker/scripts/backup.sh', ['1.0.0'], env)
    writeFileSync(join(work, '.env'), 'PROD_VERSION=1.1.0\nPREPROD_VERSION=1.0.0\n')
    fill(`${project}_data-prod`, join(work, 'preprod'))
    writeFileSync(calls, '')

    const result = run('docker/scripts/rollback.sh', ['prod', '1.0.0', '--contenu'], env)

    expect(result.status, result.stderr).toBe(0)
    expect(existsSync(join(work, 'backups/retour-depuis-1.1.0/bessege.sqlite'))).toBe(true)
    expect(query(`${project}_data-prod`, 'select email from users')).toEqual([{ email: 'lea@trail-besseges.fr' }])
    expect(versions()).toContain('PROD_VERSION=1.0.0')
    expect(composeCalls()).toEqual([
      'stop site-prod admin-prod',
      'pull admin-prod site-prod',
      'up -d --wait --wait-timeout 60 admin-prod',
      'up -d --wait --wait-timeout 60 site-prod',
    ])
  })

  it('DEP-17 : sans --contenu, seul le code revient en arrière', () => {
    writeFileSync(join(work, '.env'), 'PROD_VERSION=1.1.0\nPREPROD_VERSION=1.1.0-rc.2\n')

    const result = run('docker/scripts/rollback.sh', ['preprod', '1.1.0-rc.1'], env)

    expect(result.status, result.stderr).toBe(0)
    expect(versions()).toContain('PREPROD_VERSION=1.1.0-rc.1')
    expect(JSON.stringify(query(`${project}_data-preprod`, 'select published from blocks where key = \'page.confidentialite\''))).toContain('Titre de préprod')
  })
})

describe('contenu de prod sur le poste', () => {
  it('DEP-34 : content:pull charge le contenu de prod, sans comptes, dans l’environnement local', () => {
    fill(`${local}_data`, join(work, 'preprod'))

    const result = run('scripts/content-pull.sh', [], env)

    expect(result.status, result.stderr).toBe(0)
    expect(readFileSync(calls, 'utf8')).toContain('ssh deploy@serveur')
    expect(JSON.stringify(query(`${local}_data`, 'select published from blocks where key = \'page.confidentialite\''))).toContain('Titre de prod')
    expect(query(`${local}_data`, 'select count(*) as n from users')).toEqual([{ n: 0 }])
    expect(list(`${local}_uploads`)).toEqual(['images/photo-960.webp'])
  })

  it('DEP-34 : content:reset revient au contenu de démonstration, en gardant les comptes locaux', () => {
    fill(`${local}_data`, join(work, 'prod'))
    fill(`${local}_uploads`, join(work, 'prod-uploads'))

    const result = run('scripts/content-reset.sh', [], env)

    expect(result.status, result.stderr).toBe(0)
    expect(query(`${local}_data`, 'select count(*) as n from blocks')).toEqual([{ n: 0 }])
    expect(query(`${local}_data`, 'select email from users')).toEqual([{ email: 'lea@trail-besseges.fr' }])
    expect(list(`${local}_uploads`)).toEqual([])
    expect(readFileSync(calls, 'utf8')).toMatch(/docker-compose-test .*up/)
  })
})
