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
const status = () => page.getByRole('status', { name: 'État de la page' })
const messages = () => page.getByRole('region', { name: 'Messages' })
const title = () => page.getByRole('region', { name: 'Formulaire' }).getByLabel(/^Titre( \*)?( \(obligatoire\))?$/)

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

  await expect(messages()).toContainText('Brouillon enregistré. Il n’est pas encore visible sur le site.')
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

  await expect(messages()).toContainText('Page publiée : les modifications sont en ligne.')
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

  await expect(messages()).toContainText('Modifications annulées : la version en ligne est rétablie.')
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

test('EDI-22 : un échec de l’enregistrement affiche un message d’erreur', async () => {
  await page.goto('/pages/confidentialite')
  await title().fill('Panne du serveur')
  await page.route('**/api/blocks/page.confidentialite', route => route.request().method() === 'PUT'
    ? route.fulfill({ status: 500, json: { message: 'Erreur interne' } })
    : route.continue())

  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()

  await expect(messages().getByRole('alert')).toContainText('L’enregistrement a échoué. Réessayez.')
  await expect(status()).toContainText('Modifications non enregistrées')
  await page.unroute('**/api/blocks/page.confidentialite')
  await messages().getByRole('button', { name: 'Fermer le message' }).first().click()
  await expect(messages().getByRole('alert')).toHaveCount(0)
})

test('EDI-21 : quitter la page avec des saisies non enregistrées demande confirmation', async () => {
  await page.goto('/pages/confidentialite')
  await title().fill('Saisie à ne pas perdre')
  const nav = page.getByRole('navigation', { name: 'Back-office' })

  await nav.getByRole('link', { name: 'Mentions légales' }).click()
  const dialog = page.getByRole('dialog', { name: 'Quitter sans enregistrer ?' })
  await dialog.getByRole('button', { name: 'Rester sur la page' }).click()
  await expect(page).toHaveURL(/\/pages\/confidentialite$/)
  await expect(title()).toHaveValue('Saisie à ne pas perdre')

  await nav.getByRole('link', { name: 'Mentions légales' }).click()
  await page.getByRole('dialog', { name: 'Quitter sans enregistrer ?' }).getByRole('button', { name: 'Quitter la page' }).click()
  await expect(page).toHaveURL(/\/pages\/mentions-legales$/)
})

test('EDI-21 : sans saisie en cours, on quitte la page sans question', async () => {
  await page.goto('/pages/confidentialite')

  await page.getByRole('navigation', { name: 'Back-office' }).getByRole('link', { name: 'Mentions légales' }).click()

  await expect(page).toHaveURL(/\/pages\/mentions-legales$/)
})

test('EDI-21 : fermer l’onglet avec des saisies non enregistrées demande confirmation', async () => {
  const tab = await context.newPage()
  await tab.goto('/pages/confidentialite')
  await tab.getByRole('region', { name: 'Formulaire' }).getByLabel(/^Titre( \*)?( \(obligatoire\))?$/).click()
  await tab.keyboard.type(' !')
  const dialog = tab.waitForEvent('dialog')

  await tab.close({ runBeforeUnload: true })

  expect((await dialog).type()).toBe('beforeunload')
  await (await dialog).accept()
})

test('EDI-23 : « Voir la page en ligne » ouvre la version publiée dans un nouvel onglet', async () => {
  await page.goto('/pages/confidentialite')

  await expect(page.getByRole('link', { name: 'Voir la page en ligne (nouvel onglet)' })).toHaveAttribute('href', 'http://127.0.0.1:14000/confidentialite')
  await expect(page.getByRole('link', { name: 'Voir la page en ligne (nouvel onglet)' })).toHaveAttribute('target', '_blank')
})

test('CNT-14 / CNT-15 : l’historique liste les versions publiées ; une version restaurée devient le brouillon', async () => {
  await page.goto('/pages/confidentialite')
  await title().fill('Nouvelle politique')
  await page.getByRole('button', { name: 'Publier' }).click()
  await page.getByRole('dialog', { name: 'Publier cette page ?' }).getByRole('button', { name: 'Publier' }).click()
  await expect(status()).toContainText('Publié')

  await page.getByRole('button', { name: 'Historique' }).click()
  const history = page.getByRole('dialog', { name: 'Versions publiées' })
  await expect(history.getByRole('listitem')).toHaveCount(2)
  await expect(history.getByRole('listitem').first()).toContainText('Nouvelle politique')
  await expect(history.getByRole('listitem').first()).toContainText(/Publiée aujourd’hui à \d+ h \d\d par Lou/)

  await history.getByRole('listitem').filter({ hasText: 'Vos données' }).getByRole('button', { name: /^Restaurer/ }).click()
  await page.getByRole('dialog', { name: 'Restaurer cette version ?' }).getByRole('button', { name: 'Restaurer' }).click()

  await expect(messages()).toContainText('Version restaurée en brouillon')
  await expect(title()).toHaveValue('Vos données')
  await expect(status()).toContainText('Modifications non publiées')
})
