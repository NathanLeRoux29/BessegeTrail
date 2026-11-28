import { expect, test } from '@playwright/test'
import { protectedPages } from './pages'

for (const path of protectedPages) {
  test(`AUT-11 : ${path} redirige vers la connexion sans session`, async ({ page }) => {
    await page.goto(path)

    await expect(page).toHaveURL(/\/connexion$/)
    await expect(page.locator('h1')).toHaveText('Connexion')
  })
}
