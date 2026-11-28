import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { expectNoSeriousViolations } from '../axe'
import { editors, temporaryPassword } from '../global-setup'
import { editorPages } from './pages'

// Une session pour tout le fichier : connexion et premier mot de passe une fois.
test.describe.configure({ mode: 'serial' })

let context: BrowserContext
let page: Page

test.beforeAll(async ({ browser }) => {
  // Contexte explicite : axe-core refuse les pages de browser.newPage().
  context = await browser.newContext({ baseURL: 'http://127.0.0.1:14001' })
  page = await context.newPage()
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill(editors.navigation.email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(temporaryPassword('navigation'))
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await page.getByLabel('Mot de passe actuel').fill(temporaryPassword('navigation'))
  await page.getByLabel('Nouveau mot de passe', { exact: true }).fill('mot de passe de navigation')
  await page.getByLabel('Confirmer le nouveau mot de passe').fill('mot de passe de navigation')
  await page.getByRole('button', { name: 'Enregistrer le mot de passe' }).click()
  await expect(page).toHaveURL(/\/$/)
})

test.afterAll(() => context.close())

test('EDI-24 : la barre latérale mène à chaque page à modifier', async () => {
  const nav = page.getByRole('navigation', { name: 'Back-office' })

  await expect(nav.getByRole('link', { name: 'Tableau de bord' })).toHaveAttribute('aria-current', 'page')
  for (const label of ['Accueil', 'Infos pratiques', 'Trail 40 km', 'Marche solidaire', 'Mentions légales', 'Confidentialité', 'Header, footer et paramètres']) {
    await expect(nav.getByRole('link', { name: label, exact: true })).toBeVisible()
  }
  await expect(page.getByRole('link', { name: 'Voir le site (nouvel onglet)' })).toHaveAttribute('href', 'http://127.0.0.1:14000')
  await expect(page.getByRole('link', { name: 'Mon compte' })).toBeVisible()
})

test('EDI-24 : la barre latérale s’utilise au clavier', async () => {
  await page.goto('/')
  await page.getByRole('navigation', { name: 'Back-office' }).getByRole('link', { name: 'Tableau de bord' }).focus()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: 'Accueil', exact: true })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Enter')

  await expect(page).toHaveURL(/\/pages\/infos-pratiques$/)
  await expect(page.getByRole('link', { name: 'Infos pratiques', exact: true })).toHaveAttribute('aria-current', 'page')
})

test('EDI-24 : une page qui a des modifications non publiées est signalée', async () => {
  const block = await (await page.request.get('/api/blocks/home.contact')).json()
  await page.request.put('/api/blocks/home.contact', {
    headers: { origin: 'http://127.0.0.1:14001' },
    data: { revision: block.revision, content: { ...block.published, title: 'Écrivez-nous' } },
  })
  await page.goto('/')

  await expect(page.getByRole('link', { name: 'Accueil (modifications non publiées)' })).toBeVisible()
})

for (const path of editorPages) {
  test(`EDI-24 : ${path} n’a aucune violation d’accessibilité sérieuse ou critique`, async () => {
    await page.goto(path)

    await expect(page.locator('h1')).toHaveCount(1)
    await expectNoSeriousViolations(page)
  })
}
