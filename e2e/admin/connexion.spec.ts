import { expect, test } from '@playwright/test'
import { expectNoSeriousViolations } from '../axe'
import { editor } from '../global-setup'

test('AUT-05 : la page de connexion demande l’e-mail et le mot de passe, sans violation d’accessibilité', async ({ page }) => {
  await page.goto('/connexion')

  await expect(page.locator('h1')).toHaveText('Connexion')
  await expect(page.getByLabel('Adresse e-mail')).toBeVisible()
  await expect(page.getByLabel('Mot de passe', { exact: true })).toHaveAttribute('type', 'password')
  await expectNoSeriousViolations(page)
})

test('AUT-05 : un échec affiche « E-mail ou mot de passe incorrect »', async ({ page }) => {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('inconnu-e2e@trail-besseges.fr')
  await page.getByLabel('Mot de passe', { exact: true }).fill('mauvais-mot-de-passe')
  await page.getByRole('button', { name: 'Se connecter' }).click()

  await expect(page.getByRole('alert')).toHaveText('E-mail ou mot de passe incorrect')
  await expectNoSeriousViolations(page)
})

test('AUT-08 : se connecter, puis « Se déconnecter » renvoie à la connexion et la session n’est plus valide', async ({ page }) => {
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill(editor.email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(process.env.E2E_EDITOR_PASSWORD ?? '')
  await page.getByRole('button', { name: 'Se connecter' }).click()

  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByText(`Bonjour ${editor.name}.`)).toBeVisible()

  await page.getByRole('button', { name: 'Se déconnecter' }).click()
  await expect(page).toHaveURL(/\/connexion$/)
  expect(await (await page.request.get('/api/_auth/session')).json()).toEqual({})
})
