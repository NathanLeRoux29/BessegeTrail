import { expect, test } from '@playwright/test'
import { publicPages } from './pages'

// SOC-26 : hors production (ici, l'image de test sans configuration), aucun script
// de statistiques ; et le site ne dépose aucun cookie.
test('SOC-26 : sans serveur de statistiques configuré, aucun script ; aucun cookie déposé', async ({ page, context }) => {
  for (const path of publicPages) {
    await page.goto(path)
    await expect(page.locator('script[data-website-id]')).toHaveCount(0)
  }

  expect(await context.cookies()).toEqual([])
})
