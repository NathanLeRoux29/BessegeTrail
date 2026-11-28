import { expect, test } from '@playwright/test'

test('EPR-05 : le GPX se télécharge avec un nom lisible', async ({ page }) => {
  await page.goto('/epreuves/trail-40')

  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('link', { name: 'Télécharger le GPX' }).click(),
  ])

  expect(download.suggestedFilename()).toBe('trail-de-besseges-40km.gpx')
})

test('une épreuve inconnue renvoie une 404', async ({ page }) => {
  const response = await page.goto('/epreuves/ultra-100')

  expect(response?.status()).toBe(404)
})
