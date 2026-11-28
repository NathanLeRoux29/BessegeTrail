import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// SOC-14 : les modules de contenu utilisés par les pages (navigateur du visiteur)
// n'embarquent pas Zod (90 Ko) : ils n'importent les schémas qu'en `import type`.
const clientModules = ['menu', 'sections', 'races', 'key-figures', 'countdown', 'seo', 'structured-data', 'files', 'site', 'sitemap', 'pages']

describe('modules de contenu côté client', () => {
  it.each(clientModules)('SOC-14 : %s.ts n’importe ni Zod ni les schémas à l’exécution', (name) => {
    const source = readFileSync(new URL(`../shared/content/${name}.ts`, import.meta.url), 'utf8')
    const runtimeImports = [...source.matchAll(/^import (?!type )[^\n]* from '([^']+)'/gm)].map(match => match[1])

    expect(runtimeImports.filter(path => ['zod', './fields', './blocks'].includes(path!))).toEqual([])
  })
})
