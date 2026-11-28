// Compile la commande admin-user (cli/admin-user.ts) en un seul fichier ESM, lancé
// avec node, dans l'image comme en local. Seul better-sqlite3 (module natif) reste
// externe : il est résolu depuis node_modules (.output/server/node_modules dans
// l'image).
// Usage : node scripts/build-cli.mjs [dossier de sortie, .output/server/cli par défaut]
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const root = fileURLToPath(new URL('..', import.meta.url))
const outdir = resolve(process.argv[2] ?? resolve(root, '.output/server/cli'))

await build({
  entryPoints: [resolve(root, 'cli/admin-user.ts')],
  outfile: resolve(outdir, 'admin-user.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  external: ['better-sqlite3'],
  // Dépendances CommonJS embarquées : require() disponible dans le module ESM.
  banner: { js: 'import { createRequire } from \'node:module\'; const require = createRequire(import.meta.url);' },
  logLevel: 'warning',
})
