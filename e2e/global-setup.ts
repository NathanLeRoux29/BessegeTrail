import { execFileSync } from 'node:child_process'

// Démarre le site et l'admin, attend qu'ils soient en bonne santé (healthcheck
// des images), et les arrête à la fin des tests.
const compose = ['compose', '--file', 'docker/compose.e2e.yaml']

// Compte éditeur créé avec la vraie commande, dans le conteneur admin (AUT-01) :
// ses identifiants passent aux tests par l'environnement.
export const editor = { email: 'editrice-e2e@trail-besseges.fr', name: 'Camille' }

export default function globalSetup() {
  execFileSync('docker', [...compose, 'up', '--wait', '--wait-timeout', '120'], { stdio: 'inherit' })
  const output = execFileSync('docker', [...compose, 'exec', '-T', 'admin', 'node', '.output/server/cli/admin-user.mjs', 'create', '--email', editor.email, '--name', editor.name], { encoding: 'utf8' })
  process.env.E2E_EDITOR_PASSWORD = output.match(/Mot de passe temporaire : (\S+)/)?.[1] ?? ''

  return () => {
    execFileSync('docker', [...compose, 'down', '--volumes'], { stdio: 'inherit' })
  }
}
