import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { openEditorSession } from './session'

// Enregistrer, publier, annuler (spec 06, EDI-17 à EDI-20), sur la page
// Confidentialité : aucun test du site ne dépend de son titre.
test.describe.configure({ mode: 'serial' })

let context: BrowserContext
let page: Page
let site: Page

test.beforeAll(async ({ browser }) => {
  ({ context, page } = await openEditorSession(browser, 'publication'))
  site = await context.newPage()
})

test.afterAll(() => context.close())

const siteTitle = async () => {
  await site.goto('http://127.0.0.1:14000/confidentialite')
  return site.locator('h1').textContent()
}
const status = () => page.getByRole('status').filter({ hasText: /Publié|Modifications/ })
const title = () => page.getByRole('region', { name: 'Formulaire' }).getByLabel(/^Titre/)

test('EDI-17 : la page affiche son état, « Publié », et sa dernière action', async () => {
  await page.goto('/pages/confidentialite')

  await expect(status()).toContainText('Publié')
  await expect(status()).toContainText('Version initiale (contenu de démonstration)')
  await expect(page.getByRole('button', { name: 'Enregistrer le brouillon' })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Publier' })).toBeDisabled()
})

test('EDI-18 : « Enregistrer » crée un brouillon, invisible sur le site', async () => {
  await page.goto('/pages/confidentialite')
  await title().fill('Vos données personnelles')
  await expect(status()).toContainText('Modifications non enregistrées')

  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()

  await expect(status()).toContainText('Modifications non publiées')
  await expect(status()).toContainText(/Brouillon enregistré par Lou aujourd’hui à \d+ h \d\d/)
  await expect(page.getByRole('link', { name: 'Confidentialité (modifications non publiées)' })).toBeVisible()
  expect(await siteTitle()).toBe('Politique de confidentialité')

  await page.reload()
  await expect(title()).toHaveValue('Vos données personnelles')
  await expect(status()).toContainText('Modifications non publiées')
})

test('EDI-19 : « Publier » enregistre, demande confirmation, puis rend la page visible', async () => {
  await page.goto('/pages/confidentialite')
  await title().fill('Vos données')

  await page.getByRole('button', { name: 'Publier' }).click()
  const dialog = page.getByRole('dialog', { name: 'Publier cette page ?' })
  await expect(dialog).toContainText('visibles par tous')
  await dialog.getByRole('button', { name: 'Annuler' }).click()
  expect(await siteTitle()).toBe('Politique de confidentialité')

  await page.getByRole('button', { name: 'Publier' }).click()
  await page.getByRole('dialog', { name: 'Publier cette page ?' }).getByRole('button', { name: 'Publier' }).click()

  await expect(status()).toContainText('Publié')
  await expect(status()).toContainText(/Publié par Lou aujourd’hui à \d+ h \d\d/)
  await expect(page.getByRole('link', { name: 'Confidentialité', exact: true })).toBeVisible()
  expect(await siteTitle()).toBe('Vos données')
})

test('EDI-20 : « Annuler les modifications » demande confirmation et rétablit la version en ligne', async () => {
  await page.goto('/pages/confidentialite')
  await title().fill('Brouillon à jeter')
  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()
  await expect(status()).toContainText('Modifications non publiées')

  await page.getByRole('button', { name: 'Annuler les modifications' }).click()
  const dialog = page.getByRole('dialog', { name: 'Annuler les modifications ?' })
  await expect(dialog).toContainText('version en ligne')
  await dialog.getByRole('button', { name: 'Annuler les modifications' }).click()

  await expect(title()).toHaveValue('Vos données')
  await expect(status()).toContainText('Publié')
  await page.reload()
  await expect(title()).toHaveValue('Vos données')
})

test('EDI-20 : des saisies jamais enregistrées s’annulent aussi', async () => {
  await page.goto('/pages/confidentialite')
  await title().fill('Saisie en cours')

  await page.getByRole('button', { name: 'Annuler les modifications' }).click()
  await page.getByRole('dialog', { name: 'Annuler les modifications ?' }).getByRole('button', { name: 'Annuler les modifications' }).click()

  await expect(title()).toHaveValue('Vos données')
  await expect(status()).toContainText('Publié')
})

test('EDI-11 : avec des erreurs, rien n’est enregistré et la section fautive s’ouvre', async () => {
  await page.goto('/pages/confidentialite')
  await title().fill('')

  await page.getByRole('button', { name: 'Enregistrer (1 erreur)' }).click()

  await expect(page.getByRole('alert')).toContainText('1 erreur à corriger avant d’enregistrer')
  await expect(title()).toBeFocused()
  await expect(status()).toContainText('Modifications non enregistrées')
})
