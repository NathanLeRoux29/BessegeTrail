import { editorPages } from '../../../../packages/shared/shared/content/pages'
import { statsEvents } from '../../../../packages/shared/shared/content/stats'

// Statistiques de fréquentation du tableau de bord (DSH-06 à DSH-10), lues dans
// Umami par l'admin. Le jeton d'API reste sur le serveur (DSH-09).

export type Period = '7j' | '30j' | 'tout'
export const periods: Period[] = ['7j', '30j', 'tout']

export interface Bar {
  label: string
  value: number
}

export interface Stats {
  visitors: number
  pageviews: number
  registerClicks: number
  perDay: { date: string, visitors: number }[]
  topPages: Bar[]
  registerByRace: Bar[]
  referrers: Bar[]
  devices: Bar[]
}

export interface UmamiConfig {
  url: string
  username: string
  password: string
  websiteId: string
}

const day = 86_400_000

export function periodStart(period: Period, now: Date, since: Date): Date {
  if (period === '7j') return new Date(now.getTime() - 7 * day)
  if (period === '30j') return new Date(now.getTime() - 30 * day)
  return since
}

const pageLabels = new Map(editorPages.filter(page => page.id !== 'elements-communs').map(page => [page.path, page.label]))

export function pageLabel(path: string): string {
  return pageLabels.get(path) ?? path
}

const devices: Record<string, string> = { mobile: 'Mobile', desktop: 'Ordinateur', laptop: 'Ordinateur portable', tablet: 'Tablette' }

export function deviceLabel(device: string): string {
  return devices[device] ?? device.charAt(0).toUpperCase() + device.slice(1)
}

type Metric = { x: string, y: number }[]

// Chiffre d'Umami 3 (nombre) ou d'Umami 2 ({ value }).
function count(value: unknown): number {
  if (typeof value === 'number') return value
  return (value as { value?: number } | undefined)?.value ?? 0
}

const parisDate = new Intl.DateTimeFormat('fr-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' })

// Jours (heure de Paris) du début à la fin de la période.
function days(start: Date, end: Date): string[] {
  const list: string[] = []
  const last = parisDate.format(end)
  for (let date = new Date(`${parisDate.format(start)}T12:00:00Z`); list.at(-1) !== last && list.length < 3660; date = new Date(date.getTime() + day)) {
    list.push(date.toISOString().slice(0, 10))
  }
  return list
}

const bars = (metric: Metric, limit?: number, label = (x: string) => x): Bar[] => metric.slice(0, limit).map(({ x, y }) => ({ label: label(x), value: y }))

export interface UmamiData {
  'stats': Record<string, unknown>
  'pageviews': { sessions: Metric }
  'metrics?type=path': Metric
  'metrics?type=referrer': Metric
  'metrics?type=device': Metric
  'metrics?type=event': Metric
  'event-data/values': { value: string, total: number }[]
  'start': Date
  'end': Date
}

export function toStats(data: UmamiData): Stats {
  const visitorsByDay = new Map(data.pageviews.sessions.map(({ x, y }) => [x.slice(0, 10), y]))
  return {
    visitors: count(data.stats.visitors),
    pageviews: count(data.stats.pageviews),
    registerClicks: data['metrics?type=event'].find(({ x }) => x === statsEvents.register)?.y ?? 0,
    perDay: days(data.start, data.end).map(date => ({ date, visitors: visitorsByDay.get(date) ?? 0 })),
    topPages: bars(data['metrics?type=path'], 5, pageLabel),
    registerByRace: data['event-data/values'].map(({ value, total }) => ({ label: value, value: total })),
    referrers: bars(data['metrics?type=referrer'], 5),
    devices: bars(data['metrics?type=device'], undefined, deviceLabel),
  }
}

// Client Umami : connexion (jeton gardé en mémoire, renouvelé s'il expire),
// requêtes du tableau de bord, cache de 5 minutes par période (DSH-09).
export function createStatsService(config: UmamiConfig, clock = () => Date.now()) {
  let token: string | null = null
  const cache = new Map<Period, { at: number, stats: Stats }>()

  async function login() {
    const response = await fetch(`${config.url}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ username: config.username, password: config.password }),
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) throw new Error(`Connexion à Umami impossible (${response.status})`)
    token = (await response.json() as { token: string }).token
  }

  async function get<T>(path: string, retry = true): Promise<T> {
    if (!token) await login()
    const response = await fetch(`${config.url}/api/websites/${config.websiteId}${path}`, {
      headers: { authorization: `Bearer ${token}`, accept: 'application/json' },
      signal: AbortSignal.timeout(5000),
    })
    if (response.status === 401 && retry) {
      token = null
      return get<T>(path, false)
    }
    if (!response.ok) throw new Error(`Umami a répondu ${response.status} pour ${path}`)
    return response.json() as Promise<T>
  }

  async function fetchStats(period: Period, now: Date): Promise<Stats> {
    const website = await get<{ createdAt: string }>('')
    const start = periodStart(period, now, new Date(website.createdAt))
    const query = `startAt=${start.getTime()}&endAt=${now.getTime()}`
    // Pages : « path » pour Umami 3, « url » pour Umami 2.
    const paths = () => get<Metric>(`/metrics?${query}&type=path&limit=5`).catch(() => get<Metric>(`/metrics?${query}&type=url&limit=5`))
    const [stats, pageviews, path, referrer, device, event, values] = await Promise.all([
      get<Record<string, unknown>>(`/stats?${query}`),
      get<{ sessions: Metric }>(`/pageviews?${query}&unit=day&timezone=Europe/Paris`),
      paths(),
      get<Metric>(`/metrics?${query}&type=referrer&limit=5`),
      get<Metric>(`/metrics?${query}&type=device`),
      get<Metric>(`/metrics?${query}&type=event`),
      get<{ value: string, total: number }[]>(`/event-data/values?${query}&event=${statsEvents.register}&propertyName=epreuve`),
    ])
    return toStats({ stats, pageviews, 'metrics?type=path': path, 'metrics?type=referrer': referrer, 'metrics?type=device': device, 'metrics?type=event': event, 'event-data/values': values, start, 'end': now })
  }

  return {
    async stats(period: Period, now = new Date(clock())): Promise<Stats> {
      const cached = cache.get(period)
      if (cached && clock() - cached.at < 5 * 60_000) return cached.stats
      const stats = await fetchStats(period, now)
      cache.set(period, { at: clock(), stats })
      return stats
    },
  }
}

// Un service par configuration, gardé entre les requêtes (jeton et cache).
let shared: { key: string, service: ReturnType<typeof createStatsService> } | undefined

export function statsService(config: UmamiConfig) {
  const key = JSON.stringify(config)
  if (shared?.key !== key) shared = { key, service: createStatsService(config) }
  return shared.service
}
