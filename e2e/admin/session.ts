import { expect, type Browser } from '@playwright/test'
import { editors, temporaryPassword } from '../global-setup'

// Ouvre une session d'éditeur pour tout un fichier de tests : connexion, puis
// choix du mot de passe définitif (premier accès, AUT-03). Contexte explicite :
// axe-core refuse les pages de browser.newPage().
export async function openEditorSession(browser: Browser, key: keyof typeof editors, viewport = { width: 1280, height: 800 }) {
  const context = await browser.newContext({ baseURL: 'http://127.0.0.1:14001', viewport })
  const page = await context.newPage()
  const password = `mot de passe définitif de ${key}`
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill(editors[key].email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(temporaryPassword(key))
  await page.getByRole('button', { name: 'Se connecter' }).click()

  // Nouvelle tentative d'un test (CI) : le mot de passe a déjà été changé.
  const refused = page.getByText('E-mail ou mot de passe incorrect')
  await expect(page.getByLabel('Mot de passe actuel').or(refused)).toBeVisible()
  if (await refused.isVisible()) {
    await page.getByLabel('Mot de passe', { exact: true }).fill(password)
    await page.getByRole('button', { name: 'Se connecter' }).click()
    await expect(page).toHaveURL(/\/$/)
    return { context, page }
  }

  await page.getByLabel('Mot de passe actuel').fill(temporaryPassword(key))
  await page.getByLabel('Nouveau mot de passe', { exact: true }).fill(password)
  await page.getByLabel('Confirmer le nouveau mot de passe').fill(password)
  await page.getByRole('button', { name: 'Enregistrer le mot de passe' }).click()
  await expect(page).toHaveURL(/\/$/)
  return { context, page }
}
