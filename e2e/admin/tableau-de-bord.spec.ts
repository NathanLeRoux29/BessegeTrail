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

test('DSH-02 à DSH-04 : l’état du site, la sauvegarde et la version', async () => {
  await page.goto('/')
  const state = page.getByRole('region', { name: 'État du site' })

  await expect(state.locator('[data-indicator="site"]')).toContainText('Site en ligne')
  await expect(state.locator('[data-indicator="backup"]')).toContainText('Aucune sauvegarde')
  await expect(state.locator('[data-indicator="backup"]')).toContainText('Prévenir le développeur')
  await expect(state.locator('[data-indicator="version"]')).toContainText(/^(v\d+\.\d+\.\d+.*|Développement)Version en ligne$/)

  await state.getByRole('button', { name: 'Vérifier maintenant' }).click()
  await expect(state.locator('[data-indicator="site"]')).toContainText('Site en ligne')
})
