import { defineConfig } from 'vitest/config'
import { defineVitestProject } from '@nuxt/test-utils/config'

export default defineConfig({
  test: {
    projects: [
      // Tests d'intégration : construisent et démarrent l'app, délais allongés.
      { test: { name: 'integration', include: ['test/*.test.ts', 'test/content-migrations/*.test.ts'], environment: 'node', testTimeout: 60_000, hookTimeout: 300_000 } },
      // Composants de l'éditeur : environnement Nuxt (auto-imports, #components).
      await defineVitestProject({ test: { name: 'nuxt', include: ['test/nuxt/**/*.test.ts'], environment: 'nuxt' } }),
    ],
    // DEP-08 : la CI échoue sous 80 % de couverture du code serveur. Les fichiers
    // de route (server/api, server/routes), les middlewares (server/middleware) et
    // les plugins (server/plugins) restent minces et sont couverts par les tests
    // d'intégration ; leur logique vit dans server/utils.
    coverage: {
      enabled: true,
      provider: 'v8',
      include: ['server/**/*.ts'],
      exclude: ['server/api/**', 'server/routes/**', 'server/middleware/**', 'server/plugins/**'],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
})
