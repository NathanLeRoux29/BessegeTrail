import { expect, test, type Page } from '@playwright/test'
import { expectNoSeriousViolations } from '../axe'
import { editors, temporaryPassword } from '../global-setup'

// Un même compte, de la première connexion au changement de mot de passe.
test.describe.configure({ mode: 'serial' })

const editor = editors.compte
const chosenPassword = 'un mot de passe bien a moi'
const finalPassword = 'encore un autre mot de passe'

async function login(page: Page, password: string) {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill(editor.email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
}

async function fillPasswordForm(page: Page, current: string, next: string) {
  await page.getByLabel('Mot de passe actuel').fill(current)
  await page.getByLabel('Nouveau mot de passe', { exact: true }).fill(next)
  await page.getByLabel('Confirmer le nouveau mot de passe').fill(next)
  await page.getByRole('button', { name: 'Enregistrer le mot de passe' }).click()
}

test('AUT-03 : à la première connexion, le mot de passe temporaire doit être remplacé avant tout', async ({ page }) => {
  await login(page, temporaryPassword('compte'))
  await expect(page).toHaveURL(/\/mot-de-passe$/)
  await expectNoSeriousViolations(page)

  await page.goto('/mon-compte')
  await expect(page).toHaveURL(/\/mot-de-passe$/)

  await fillPasswordForm(page, temporaryPassword('compte'), chosenPassword)
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(`Bonjour ${editor.name}`)
})

test('AUT-10 : dans « Mon compte », l’éditeur modifie son prénom et son mot de passe, l’ancien étant exigé', async ({ page }) => {
  await login(page, chosenPassword)
  await page.getByRole('link', { name: 'Mon compte' }).click()
  await expect(page.locator('h1')).toHaveText('Mon compte')
  await expectNoSeriousViolations(page)

  await page.getByLabel('Prénom affiché dans le back-office').fill('Dominique-Anne')
  await page.getByRole('button', { name: 'Enregistrer le prénom' }).click()
  await expect(page.getByText('Prénom enregistré.')).toBeVisible()

  await fillPasswordForm(page, 'pas le bon ancien mot de passe', finalPassword)
  await expect(page.getByRole('alert').filter({ hasText: 'Mot de passe actuel incorrect' })).toBeVisible()

  await fillPasswordForm(page, chosenPassword, finalPassword)
  await expect(page.getByText('Mot de passe modifié. Vos autres sessions ont été fermées.')).toBeVisible()

  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Bonjour Dominique-Anne')
})

test('AUT-10 : le nouveau mot de passe est celui qui permet de se connecter', async ({ page }) => {
  await login(page, chosenPassword)
  await expect(page.getByRole('alert')).toHaveText('E-mail ou mot de passe incorrect')

  await login(page, finalPassword)
  await expect(page).toHaveURL(/\/$/)
})
