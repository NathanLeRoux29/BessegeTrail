import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { openEditorSession } from './session'

// Tableau de bord (spec 07).
test.describe.configure({ mode: 'serial' })

let context: BrowserContext
let page: Page

test.beforeAll(async ({ browser }) => {
  ({ context, page } = await openEditorSession(browser, 'tableau'))
})

test.afterAll(() => context.close())

test('DSH-01 : après la connexion, le tableau de bord salue l’éditeur et compte les jours avant le départ', async () => {
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bonjour Noa')
  await expect(page.getByText(/^Départ dans \d+ jours?$|^Départ dans moins d’un jour$|^La course a eu lieu$/)).toBeVisible()
})

test('DSH-02 à DSH-05 : l’état du site, la sauvegarde, la version et l’espace disque', async () => {
  await page.goto('/')
  const state = page.getByRole('region', { name: 'État du site' })

  await expect(state.locator('[data-indicator="site"]')).toContainText('Site en ligne')
  await expect(state.locator('[data-indicator="backup"]')).toContainText('Aucune sauvegarde')
  await expect(state.locator('[data-indicator="backup"]')).toContainText('Prévenir le développeur')
  await expect(state.locator('[data-indicator="version"]')).toContainText(/^(v\d+\.\d+\.\d+.*|Développement)Version en ligne$/)

  // DSH-05 : espace disque du volume de la base.
  await expect(state.locator('[data-indicator="disk"]')).toContainText(/\d+ % libre/)

  await state.getByRole('button', { name: 'Vérifier maintenant' }).click()
  await expect(state.locator('[data-indicator="site"]')).toContainText('Site en ligne')
})

test('DSH-11 : une page modifiée apparaît dans « À faire », avec l’auteur, la date et « Ouvrir »', async () => {
  const block = await (await page.request.get('/api/blocks/race.marche-solidaire')).json()
  await page.request.put('/api/blocks/race.marche-solidaire', {
    headers: { origin: 'http://127.0.0.1:14001' },
    data: { revision: block.revision, content: { ...block.published, price: 'Participation libre' } },
  })
  await page.goto('/')
  const todo = page.getByRole('region', { name: /^À faire/ })

  const line = todo.getByRole('listitem').filter({ hasText: 'Marche solidaire : modifications non publiées' })
  await expect(line).toContainText(/Brouillon enregistré par Noa aujourd’hui à \d+ h \d\d/)

  await line.getByRole('link', { name: 'Ouvrir : Marche solidaire : modifications non publiées' }).click()
  await expect(page).toHaveURL(/\/pages\/epreuve-marche-solidaire$/)
})

test('DSH-14 : une tuile par page éditable, avec son état', async () => {
  await page.goto('/')
  const tiles = page.getByRole('region', { name: 'Modifier une page' }).getByRole('link')

  await expect(tiles).toHaveCount(10)
  await expect(tiles.filter({ hasText: 'Marche solidaire' })).toContainText('Brouillon')
  for (const tile of await tiles.all()) await expect(tile).toContainText(/Publié|Brouillon|Masquée/)

  await tiles.filter({ hasText: 'Infos pratiques' }).click()
  await expect(page).toHaveURL(/\/pages\/infos-pratiques$/)
})

test('DSH-10 : Umami indisponible : message dédié, le reste du tableau de bord fonctionne', async () => {
  await page.goto('/')

  await expect(page.getByRole('region', { name: 'Fréquentation' })).toContainText('Statistiques indisponibles pour le moment')
  await expect(page.getByRole('region', { name: 'État du site' }).locator('[data-indicator="site"]')).toContainText('Site en ligne')
  await expect(page.getByRole('region', { name: 'Modifier une page' }).getByRole('link')).toHaveCount(10)
})

test('DSH-06 à DSH-08 : chiffres, courbe des visiteurs par jour avec son tableau, et listes', async () => {
  const stats = {
    visitors: 1240,
    pageviews: 3980,
    registerClicks: 312,
    perDay: [{ date: '2026-11-26', visitors: 20 }, { date: '2026-11-27', visitors: 30 }, { date: '2026-11-28', visitors: 45 }],
    topPages: [{ label: 'Accueil', value: 900 }],
    registerByRace: [{ label: 'La Cévenole', value: 150 }],
    referrers: [{ label: 'google.com', value: 500 }],
    devices: [{ label: 'Mobile', value: 800 }, { label: 'Ordinateur', value: 200 }],
  }
  await page.route('**/api/dashboard/stats?*', route => route.fulfill({ json: stats }))
  await page.goto('/')
  const section = page.getByRole('region', { name: 'Fréquentation' })

  await expect(section).toContainText(/Visiteurs uniques\s*1\s240/)
  await expect(section).toContainText(/Clics « S’inscrire »\s*312/)
  await expect(section.locator('svg .chart-line')).toHaveAttribute('d', /^M.+L.+L/)
  await section.getByText('Voir le tableau des visiteurs par jour').click()
  await expect(section.getByRole('table')).toBeVisible()
  await expect(section.getByRole('table').getByRole('row')).toHaveCount(4)
  await expect(section.getByRole('table')).toContainText('vendredi 27 novembre')
  await expect(section).toContainText('La Cévenole')
  await expect(section).toContainText(/Mobile\s*80 %/)

  const request = page.waitForRequest(/\/api\/dashboard\/stats\?periode=7j/)
  await section.getByRole('button', { name: '7 jours' }).click()
  await request
  await expect(section.getByRole('button', { name: '7 jours' })).toHaveAttribute('aria-pressed', 'true')
  await page.unroute('**/api/dashboard/stats?*')
})
