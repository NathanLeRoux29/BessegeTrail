import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const root = new URL('..', import.meta.url).pathname

describe('secrets', () => {
  it('AUT-18 : aucun fichier .env n’est versionné, à part .env.example', () => {
    const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n')

    expect(tracked.filter(file => /(^|\/)\.env(\.|$)/.test(file))).toEqual(['.env.example'])
  })

  it('AUT-18 : .env.example documente les secrets sans leur donner de valeur', () => {
    const example = readFileSync(new URL('../.env.example', import.meta.url), 'utf8')
    const variables = Object.fromEntries(example.split('\n').filter(line => /^[A-Z_]+=/.test(line)).map(line => line.split('=') as [string, string]))

    expect(Object.keys(variables)).toEqual(expect.arrayContaining(['NUXT_APP_SECRET', 'NUXT_PUBLIC_SITE_URL']))
    expect(variables.NUXT_APP_SECRET).toBe('')
  })
})
