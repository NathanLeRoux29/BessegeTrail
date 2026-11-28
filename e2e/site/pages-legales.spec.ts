import { expect, test } from '@playwright/test'

test('SOC-08 : les liens du footer mènent aux pages légales', async ({ page }) => {
  await page.goto('/')
  await page.locator('footer').getByRole('link', { name: 'Mentions légales' }).click()

  await expect(page).toHaveURL(/\/mentions-legales$/)
  await expect(page.locator('h1')).toHaveText('Mentions légales')
})

test('SOC-09 : une URL inconnue répond 404, avec un lien vers l’accueil', async ({ page }) => {
  const response = await page.goto('/page-inconnue')

  expect(response?.status()).toBe(404)
  await expect(page.locator('h1')).toHaveText('Page introuvable')
  await page.getByRole('link', { name: 'Retour à l’accueil' }).click()
  await expect(page).toHaveURL(/\/$/)
})
