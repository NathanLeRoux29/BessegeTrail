import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'

const root = fileURLToPath(new URL('../..', import.meta.url))

function docker(...args: string[]): string {
  return execFileSync('docker', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
}

async function waitForHealth(container: string, expected: string, timeoutMs: number): Promise<string> {
  const deadline = Date.now() + timeoutMs
  let status = ''
  while (Date.now() < deadline) {
    status = docker('inspect', '--format', '{{.State.Health.Status}}', container)
    if (status === expected) return status
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  return status
}

describe.each(['site', 'admin'])('image Docker %s', (app) => {
  const image = `bessege-test/${app}:test`
  const version = '1.2.3-test.1'
  const containers: string[] = []

  beforeAll(() => {
    docker('build', '--file', 'docker/app.Dockerfile', '--build-arg', `APP=${app}`, '--build-arg', `VERSION=${version}`, '--tag', image, '.')
  })

  afterAll(() => {
    for (const container of containers) docker('rm', '--force', container)
    docker('rmi', '--force', image)
  })

  it('DEP-01 : part de Node 24 sur Alpine', () => {
    const output = docker('run', '--rm', '--entrypoint', 'sh', image, '-c', 'node --version && cat /etc/alpine-release')
    const [nodeVersion, alpineRelease] = output.split('\n')

    expect(nodeVersion).toMatch(/^v24\./)
    expect(alpineRelease).toMatch(/^\d+\.\d+/)
  })

  it('DEP-01 : ne contient que l’app compilée, sans code source ni pnpm', () => {
    const files = docker('run', '--rm', '--entrypoint', 'ls', image, '-A', '/app')
    const pnpm = docker('run', '--rm', '--entrypoint', 'sh', image, '-c', 'command -v pnpm || echo absent')

    expect(files).toBe('.output')
    expect(pnpm).toBe('absent')
  })

  it('AUT-19 : s’exécute avec l’utilisateur node, sans les droits root', () => {
    expect(docker('inspect', '--format', '{{.Config.User}}', image)).toBe('node')
    expect(docker('run', '--rm', '--entrypoint', 'id', image, '-u')).not.toBe('0')
  })

  it('DEP-01 : devient healthy et /api/health répond avec le nom du service', async () => {
    expect(docker('inspect', '--format', '{{json .Config.Healthcheck.Test}}', image)).toContain('/api/health')

    const container = docker('run', '--detach', '--publish', '127.0.0.1::3000', image)
    containers.push(container)

    expect(await waitForHealth(container, 'healthy', 60_000)).toBe('healthy')
    const port = docker('port', container, '3000').split(':').at(-1)
    const response = await fetch(`http://127.0.0.1:${port}/api/health`)
    expect(await response.json()).toEqual({ status: 'ok', service: app, version })
  })

  it(app === 'admin'
    ? 'CNT-26 : crée /data/bessege.sqlite et ses tables au démarrage'
    : 'CNT-26 : ne crée pas de base au démarrage', async () => {
    const container = docker('run', '--detach', image)
    containers.push(container)
    expect(await waitForHealth(container, 'healthy', 60_000)).toBe('healthy')

    // node:sqlite (intégré à Node) lit la base sans passer par le code de l'app.
    const tables = docker('exec', container, 'node', '--no-warnings', '--eval', `
      const { existsSync } = require('node:fs')
      if (!existsSync('/data/bessege.sqlite')) { console.log('absente'); process.exit() }
      const db = new (require('node:sqlite').DatabaseSync)('/data/bessege.sqlite', { readOnly: true })
      console.log(db.prepare("SELECT group_concat(name) AS names FROM (SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('blocks', 'users', 'page_versions') ORDER BY name)").get().names)
    `)
    expect(tables).toBe(app === 'admin' ? 'blocks,page_versions,users' : 'absente')
  })

  it.skipIf(app !== 'admin')('AUT-01 : la commande admin-user crée un compte dans le conteneur admin', async () => {
    const container = docker('run', '--detach', image)
    containers.push(container)
    expect(await waitForHealth(container, 'healthy', 60_000)).toBe('healthy')

    const output = docker('exec', container, 'node', '.output/server/cli/admin-user.mjs', 'create', '--email', 'marie@trail-besseges.fr', '--name', 'Marie')

    expect(output).toContain('Compte créé : marie@trail-besseges.fr')
    expect(output).toMatch(/Mot de passe temporaire : \S{12,}/)
  })

  it.skipIf(app !== 'admin')('CNT-19 : sharp convertit une photo dans le conteneur admin (module natif embarqué)', async () => {
    const container = docker('run', '--detach', image)
    containers.push(container)
    expect(await waitForHealth(container, 'healthy', 60_000)).toBe('healthy')

    // Même entrée (ESM) que le serveur : Nitro n'embarque que les fichiers utilisés.
    const output = docker('exec', '--workdir', '/app/.output/server', container, 'node', '--input-type=module', '--eval', `
      const sharp = (await import('sharp')).default
      const webp = await sharp({ create: { width: 64, height: 64, channels: 3, background: '#335544' } }).webp().toBuffer()
      console.log((await sharp(webp).metadata()).format)
    `)
    expect(output).toBe('webp')
  })

  it('DEP-13 : porte le numéro de version dans ses métadonnées', () => {
    expect(docker('inspect', '--format', '{{index .Config.Labels "org.opencontainers.image.version"}}', image)).toBe(version)
  })

  it('DEP-01 : passe à unhealthy quand le serveur ne répond pas', async () => {
    const container = docker('run', '--detach', '--entrypoint', 'sleep',
      '--health-interval=1s', '--health-timeout=1s', '--health-retries=2', '--health-start-period=0s',
      image, '600')
    containers.push(container)

    expect(await waitForHealth(container, 'unhealthy', 30_000)).toBe('unhealthy')
  })
})
