import { execFileSync } from 'node:child_process'

// Démarre le site et l'admin, attend qu'ils soient en bonne santé (healthcheck
// des images), et les arrête à la fin des tests.
const compose = ['compose', '--file', 'docker/compose.e2e.yaml']

// Comptes éditeurs, un par scénario (les tests tournent en parallèle et changent
// des mots de passe), créés avec la vraie commande dans le conteneur admin
// (AUT-01). Mot de passe temporaire : variable E2E_PASSWORD_<CLÉ>.
export const editors = {
  deconnexion: { email: 'deconnexion-e2e@trail-besseges.fr', name: 'Camille' },
  compte: { email: 'compte-e2e@trail-besseges.fr', name: 'Dominique' },
  navigation: { email: 'navigation-e2e@trail-besseges.fr', name: 'Sacha' },
  editeur: { email: 'editeur-e2e@trail-besseges.fr', name: 'Alex' },
  publication: { email: 'publication-e2e@trail-besseges.fr', name: 'Lou' },
  formulaires: { email: 'formulaires-e2e@trail-besseges.fr', name: 'Sam' },
  tableau: { email: 'tableau-e2e@trail-besseges.fr', name: 'Noa' },
}

export function temporaryPassword(key: keyof typeof editors): string {
  return process.env[`E2E_PASSWORD_${key.toUpperCase()}`] ?? ''
}

export default function globalSetup() {
  execFileSync('docker', [...compose, 'up', '--wait', '--wait-timeout', '120'], { stdio: 'inherit' })
  for (const [key, editor] of Object.entries(editors)) {
    const output = execFileSync('docker', [...compose, 'exec', '-T', 'admin', 'node', '.output/server/cli/admin-user.mjs', 'create', '--email', editor.email, '--name', editor.name], { encoding: 'utf8' })
    process.env[`E2E_PASSWORD_${key.toUpperCase()}`] = output.match(/Mot de passe temporaire : (\S+)/)?.[1] ?? ''
  }

  return () => {
    execFileSync('docker', [...compose, 'down', '--volumes'], { stdio: 'inherit' })
  }
}
