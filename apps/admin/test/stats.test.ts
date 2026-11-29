import { createServer, type IncomingMessage, type Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { createStatsService, deviceLabel, pageLabel, periodStart, toStats } from '../server/utils/stats'

// Umami simulé (forme de l'API d'Umami 3) : connexion, puis les requêtes du
// tableau de bord, avec le jeton de session.
let server: Server
let base: string
let requests: IncomingMessage[] = []
let available = true

const umami = {
  'stats': { pageviews: 3980, visitors: 1240, visits: 1500, bounces: 400, totaltime: 0 },
  'pageviews': { pageviews: [{ x: '2026-11-27T00:00:00Z', y: 80 }, { x: '2026-11-28T00:00:00Z', y: 120 }], sessions: [{ x: '2026-11-27T00:00:00Z', y: 30 }, { x: '2026-11-28T00:00:00Z', y: 45 }] },
  'metrics?type=path': [{ x: '/', y: 900 }, { x: '/epreuves/trail-40', y: 400 }, { x: '/infos-pratiques', y: 300 }, { x: '/page-inconnue', y: 10 }],
  'metrics?type=referrer': [{ x: 'google.com', y: 500 }, { x: 'facebook.com', y: 200 }],
  'metrics?type=device': [{ x: 'mobile', y: 800 }, { x: 'desktop', y: 400 }, { x: 'tablet', y: 40 }],
  'metrics?type=event': [{ x: 'inscription', y: 312 }, { x: 'resultats', y: 20 }],
  'event-data/values': [{ value: 'La Cévenole', total: 150 }, { value: 'Toutes les épreuves', total: 100 }],
  'website': { id: 'site', createdAt: '2026-10-01T00:00:00Z' },
}

beforeAll(async () => {
  server = createServer((request, response) => {
    requests.push(request)
    const url = new URL(request.url!, 'http://umami')
    response.setHeader('content-type', 'application/json')
    if (!available) {
      response.statusCode = 503
      return response.end('{}')
    }
    if (url.pathname === '/api/auth/login') return response.end(JSON.stringify({ token: 'jeton-secret-umami' }))
    if (request.headers.authorization !== 'Bearer jeton-secret-umami') {
      response.statusCode = 401
      return response.end('{}')
    }
    const [, , , , resource] = url.pathname.split('/')
    const key = resource === 'metrics' ? `metrics?type=${url.searchParams.get('type')}` : resource === 'event-data' ? 'event-data/values' : resource ?? 'website'
    response.end(JSON.stringify(umami[key as keyof typeof umami] ?? umami.website))
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

afterAll(() => server.close())

beforeEach(() => {
  requests = []
  available = true
})

const now = new Date('2026-11-28T15:00:00+01:00')
const service = (clock = () => now.getTime()) => createStatsService({ url: base, username: 'admin', password: 'mot-de-passe-umami', websiteId: 'site' }, clock)

describe('statistiques de fréquentation (Umami)', () => {
  it('DSH-06 : visiteurs uniques, pages vues et clics d’inscription, pour la période choisie', async () => {
    const stats = await service().stats('30j', now)

    expect(stats).toMatchObject({ visitors: 1240, pageviews: 3980, registerClicks: 312 })
    const query = new URL(requests.find(request => request.url!.includes('/stats?'))!.url!, base).searchParams
    expect(Number(query.get('startAt'))).toBe(periodStart('30j', now, new Date('2026-10-01T00:00:00Z')).getTime())
    expect(Number(query.get('endAt'))).toBe(now.getTime())
  })

  it('DSH-06 : les trois périodes, 7 jours, 30 jours et depuis le début', () => {
    const since = new Date('2026-10-01T00:00:00Z')

    expect(periodStart('7j', now, since)).toEqual(new Date(now.getTime() - 7 * 86_400_000))
    expect(periodStart('30j', now, since)).toEqual(new Date(now.getTime() - 30 * 86_400_000))
    expect(periodStart('tout', now, since)).toEqual(since)
  })

  it('DSH-09 : le jeton Umami reste sur le serveur : il n’apparaît pas dans les statistiques renvoyées', async () => {
    const stats = await service().stats('7j', now)

    expect(JSON.stringify(stats)).not.toMatch(/jeton-secret-umami|mot-de-passe-umami/)
    expect(requests.filter(request => request.url !== '/api/auth/login').every(request => request.headers.authorization === 'Bearer jeton-secret-umami')).toBe(true)
  })

  it('DSH-09 : les statistiques sont gardées en cache 5 minutes', async () => {
    let clock = now.getTime()
    const stats = service(() => clock)

    await stats.stats('7j', now)
    const first = requests.length
    clock += 4 * 60_000
    await stats.stats('7j', now)
    expect(requests.length).toBe(first)

    clock += 2 * 60_000
    await stats.stats('7j', now)
    expect(requests.length).toBeGreaterThan(first)
  })

  it('DSH-10 : si Umami ne répond pas, une erreur (le tableau de bord affiche « Statistiques indisponibles »)', async () => {
    available = false

    await expect(service().stats('7j', now)).rejects.toThrow()
  })
})

describe('mise en forme des statistiques', () => {
  it('DSH-07 : visiteurs par jour, jours sans visite compris', () => {
    const stats = toStats({ ...umami, start: new Date('2026-11-25T12:00:00Z'), end: now })

    expect(stats.perDay).toEqual([
      { date: '2026-11-25', visitors: 0 },
      { date: '2026-11-26', visitors: 0 },
      { date: '2026-11-27', visitors: 30 },
      { date: '2026-11-28', visitors: 45 },
    ])
  })

  it('DSH-08 : pages les plus vues (5 au plus, nommées), clics par épreuve, provenances et appareils', () => {
    const stats = toStats({ ...umami, start: new Date('2026-11-25T12:00:00Z'), end: now })

    expect(stats.topPages).toEqual([
      { label: 'Accueil', value: 900 },
      { label: 'Trail 40 km', value: 400 },
      { label: 'Infos pratiques', value: 300 },
      { label: '/page-inconnue', value: 10 },
    ])
    expect(stats.registerByRace).toEqual([{ label: 'La Cévenole', value: 150 }, { label: 'Toutes les épreuves', value: 100 }])
    expect(stats.referrers).toEqual([{ label: 'google.com', value: 500 }, { label: 'facebook.com', value: 200 }])
    expect(stats.devices).toEqual([{ label: 'Mobile', value: 800 }, { label: 'Ordinateur', value: 400 }, { label: 'Tablette', value: 40 }])
  })

  it('DSH-08 : au plus 5 pages et 5 provenances', () => {
    const many = Array.from({ length: 8 }, (_, index) => ({ x: `/p${index}`, y: 10 - index }))
    const stats = toStats({ ...umami, 'metrics?type=path': many, 'metrics?type=referrer': many, 'start': now, 'end': now })

    expect(stats.topPages).toHaveLength(5)
    expect(stats.referrers).toHaveLength(5)
  })

  it('Umami 2 : chiffres sous la forme { value }', () => {
    const stats = toStats({ ...umami, stats: { pageviews: { value: 12 }, visitors: { value: 5 } }, start: now, end: now })

    expect(stats).toMatchObject({ visitors: 5, pageviews: 12 })
  })

  it('libellés des pages et des appareils', () => {
    expect(pageLabel('/')).toBe('Accueil')
    expect(pageLabel('/epreuves/marche-solidaire')).toBe('Marche solidaire')
    expect(pageLabel('/autre')).toBe('/autre')
    expect(deviceLabel('laptop')).toBe('Ordinateur portable')
    expect(deviceLabel('console')).toBe('Console')
  })
})
