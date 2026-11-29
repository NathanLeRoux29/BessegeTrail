import { readdirSync, readFileSync } from 'node:fs'
import { parse } from 'yaml'
import { describe, expect, it } from 'vitest'

// Le contenu ne descend que de la prod vers la préprod et le poste (DEP-35,
// CNT-29) ; retour arrière manuel (DEP-17). Comportement des scripts :
// docker/test/scripts.test.ts (pnpm test:docker).

const read = (path: string) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const serverScripts = readdirSync(new URL('../docker/scripts/', import.meta.url)).filter(name => name.endsWith('.sh'))

// Volumes de prod montés en écriture par un script : `volume data-prod)":/data` sans « :ro ».
const writablePrdMounts = (script: string) => [...script.matchAll(/volume (data|uploads)-prod\)"?:\/[\w-]+(:ro)?/g)].filter(match => !match[2]).map(match => match[0])

describe('sens unique du contenu', () => {
  it('DEP-35 : seuls la sauvegarde (son état pour l’admin) et la restauration d’une sauvegarde de prod écrivent dans la prod', () => {
    const writers = serverScripts.filter(name => writablePrdMounts(read(`docker/scripts/${name}`)).length > 0).sort()

    expect(writers).toEqual(['backup.sh', 'lib.sh'])
    // lib.sh : restore_content, qui ne lit que $BACKUPS (sauvegardes de prod).
    const lib = read('docker/scripts/lib.sh')
    expect(lib.slice(lib.indexOf('restore_content()'))).not.toMatch(/preprod/)
    // backup.sh : seulement le fichier d'état backup-status.json (DEP-28).
    expect(read('docker/scripts/backup.sh')).toMatch(/volume data-prod\)":\/data "\$TOOLS_IMAGE" sh -c 'cat > \/data\/backup-status\.json'/)
  })

  it('DEP-32 / DEP-35 : la copie vers la préprod et l’export vers le poste lisent la prod en lecture seule', () => {
    for (const name of ['copy-prod-to-preprod.sh', 'export-content.sh']) {
      const script = read(`docker/scripts/${name}`)
      expect(writablePrdMounts(script), name).toEqual([])
      expect(script, name).toMatch(/volume data-prod\)":\/\w+:ro/)
    }
  })

  it('DEP-35 / CNT-29 : content:pull ne fait que lire le serveur, et rien n’envoie de contenu vers lui', () => {
    const pull = read('scripts/content-pull.sh')

    expect([...pull.matchAll(/^\s*ssh .*$/gm)].map(match => match[0].trim())).toEqual(['ssh "$server" /opt/bessege/scripts/export-content.sh > "$archive/contenu.tar.gz"'])
    for (const file of ['scripts/content-pull.sh', 'scripts/content-reset.sh', ...readdirSync(new URL('../.github/workflows/', import.meta.url)).map(name => `.github/workflows/${name}`)]) {
      expect(read(file), file).not.toMatch(/\b(scp|rsync|sftp)\b/)
    }
  })

  it('DEP-34 : les commandes content:pull et content:reset', () => {
    const scripts = JSON.parse(read('package.json')).scripts

    expect(scripts['content:pull']).toBe('bash scripts/content-pull.sh')
    expect(scripts['content:reset']).toBe('bash scripts/content-reset.sh')
  })
})

interface Rollback {
  name: string
  on: { workflow_dispatch: { inputs: Record<string, { type: string, options?: string[], required?: boolean, default?: unknown }> } }
  concurrency: { 'group': string, 'cancel-in-progress': boolean }
  permissions: Record<string, string>
  jobs: Record<string, { 'environment': string, 'runs-on': string, 'steps': { name: string, run?: string, env?: Record<string, string> }[] }>
}

describe('workflow « Rollback »', () => {
  const workflow = parse(read('.github/workflows/rollback.yml')) as Rollback
  const job = Object.values(workflow.jobs)[0]!
  const scripts = job.steps.map(step => step.run ?? '').join('\n')

  it('DEP-17 : lancé à la main, avec l’environnement, la version et la restauration du contenu', () => {
    expect(workflow.name).toBe('rollback')
    expect(Object.keys(workflow.on)).toEqual(['workflow_dispatch'])
    const { inputs } = workflow.on.workflow_dispatch
    expect(inputs.environnement).toMatchObject({ type: 'choice', options: ['preprod', 'production'], required: true })
    expect(inputs.version).toMatchObject({ type: 'string', required: true })
    expect(inputs.contenu).toMatchObject({ type: 'boolean', default: false })
  })

  it('DEP-16 : utilise les secrets de l’environnement choisi', () => {
    expect(job.environment).toBe('${{ inputs.environnement }}')
    expect(workflow.permissions).toEqual({ contents: 'read' })
  })

  it('DEP-17 : appelle rollback.sh sur le serveur, les entrées passant par des variables d’environnement', () => {
    expect(scripts).toContain('/opt/bessege/scripts/rollback.sh "$target" "$VERSION"')
    expect(scripts).not.toMatch(/\$\{\{\s*inputs\./)
  })

  it('DEP-17 : la version est vérifiée avant SSH (le shell du serveur relit la commande)', () => {
    const check = scripts.indexOf('^[0-9]+\\.[0-9]+\\.[0-9]+(-[0-9A-Za-z.]+)?$')

    expect(check).toBeGreaterThan(-1)
    expect(check).toBeLessThan(scripts.indexOf('ssh "$SERVER"'))
  })

  it('jamais en même temps qu’un autre déploiement du même environnement', () => {
    expect(workflow.concurrency).toEqual({ 'group': 'deploiement-${{ inputs.environnement }}', 'cancel-in-progress': false })
  })
})
