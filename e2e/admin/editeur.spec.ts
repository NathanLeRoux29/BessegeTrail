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

const preview = () => page.frameLocator('iframe[title="Aperçu de la page avec les modifications en cours"]')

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

test('EDI-04 : l’aperçu affiche la page avec les composants du site', async () => {
  await page.goto('/pages/accueil')

  await expect(preview().getByRole('heading', { level: 1 })).toHaveText('Trail de Bessèges')
  await expect(preview().locator('footer')).toBeAttached()
})

test('EDI-05 : une saisie met à jour l’aperçu en moins d’une seconde, sans enregistrer', async () => {
  await page.goto('/pages/accueil')
  const form = page.getByRole('region', { name: 'Formulaire' })
  await form.getByRole('button', { name: 'Présentation' }).click()
  await expect(preview().locator('#presentation h2')).toHaveText('L’événement')

  await form.getByLabel('Titre', { exact: true }).fill('Notre premier trail')

  await expect(preview().locator('#presentation h2')).toHaveText('Notre premier trail', { timeout: 1000 })
  const block = await (await page.request.get('/api/blocks/home.presentation')).json()
  expect(block.draft).toBeNull()
})

test('EDI-09 : un clic sur un lien de l’aperçu ne navigue pas', async () => {
  await page.goto('/pages/accueil')
  await expect(preview().locator('#presentation h2')).toBeVisible()

  await preview().locator('#epreuves a').first().click()
  await preview().locator('#accueil').getByRole('link', { name: /S’inscrire/ }).click()
  await page.waitForTimeout(500)

  expect(page.frames().map(frame => new URL(frame.url()).pathname)).toEqual(['/pages/accueil', '/apercu/accueil'])
  expect(context.pages()).toHaveLength(1)
})

test('une page inconnue de l’éditeur répond 404', async () => {
  const response = await page.goto('/pages/inconnue')

  expect(response?.status()).toBe(404)
})
