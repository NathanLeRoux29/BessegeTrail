import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { openEditorSession } from './session'

// Écran d'édition d'une page (spec 06), sur un écran d'ordinateur de 1280 px.
test.describe.configure({ mode: 'serial' })

let context: BrowserContext
let page: Page

test.beforeAll(async ({ browser }) => {
  ({ context, page } = await openEditorSession(browser, 'editeur'))
})

test.afterAll(() => context.close())

test('EDI-01 : l’aperçu à gauche (environ 60 %), le formulaire à droite, à 1280 px', async () => {
  await page.goto('/pages/accueil')

  const preview = await page.getByRole('region', { name: 'Aperçu' }).boundingBox()
  const form = await page.getByRole('region', { name: 'Formulaire' }).boundingBox()
  expect(preview!.x + preview!.width).toBeLessThanOrEqual(form!.x + 1)
  expect(preview!.width / (preview!.width + form!.width)).toBeGreaterThan(0.55)
  expect(preview!.width / (preview!.width + form!.width)).toBeLessThan(0.65)
  expect(preview!.y).toBe(form!.y)
})

test('EDI-02 : les sections dans l’ordre d’affichage, une seule dépliée à la fois', async () => {
  await page.goto('/pages/accueil')
  const form = page.getByRole('region', { name: 'Formulaire' })

  await expect(form.locator('[data-section-title]')).toHaveText(['Bannière', 'Présentation', 'Les épreuves', 'Galerie', 'Bénévoles', 'Partenaires', 'Contact'])
  await expect(form.getByRole('button', { name: 'Bannière' })).toHaveAttribute('aria-expanded', 'true')

  await form.getByRole('button', { name: 'Galerie' }).click()

  await expect(form.getByRole('button', { name: 'Galerie' })).toHaveAttribute('aria-expanded', 'true')
  await expect(form.locator('[aria-expanded="true"]')).toHaveCount(1)
  await expect(form.getByRole('button', { name: 'Bannière' })).toHaveAttribute('aria-expanded', 'false')
})

test('EDI-02 : une section dépliée se replie d’un second clic', async () => {
  await page.goto('/pages/infos-pratiques')
  const form = page.getByRole('region', { name: 'Formulaire' })

  await form.getByRole('button', { name: 'En-tête de la page' }).click()

  await expect(form.locator('[aria-expanded="true"]')).toHaveCount(0)
})

test('EDI-02 : chaque page a ses sections (épreuve)', async () => {
  await page.goto('/pages/epreuve-trail-13')

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trail 13 km')
  await expect(page.getByText('Épreuve', { exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Formulaire' }).locator('[data-section-title]')).toHaveText(['Informations générales', 'Parcours', 'Inscription et résultats'])
})

test('une page inconnue de l’éditeur répond 404', async () => {
  const response = await page.goto('/pages/inconnue')

  expect(response?.status()).toBe(404)
})
