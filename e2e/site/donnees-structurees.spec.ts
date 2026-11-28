import { expect, test } from '@playwright/test'

test('INF-12 : la page Infos pratiques contient les données structurées FAQPage', async ({ page }) => {
  await page.goto('/infos-pratiques')
  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents()
  const faq = scripts.map(script => JSON.parse(script)).find(data => data['@type'] === 'FAQPage')

  expect(faq?.mainEntity.length).toBe(await page.locator('#faq details').count())
  expect(faq?.mainEntity[0]).toMatchObject({ '@type': 'Question', 'acceptedAnswer': { '@type': 'Answer' } })
})
