import { expect, test } from '@playwright/test'
import { publicPages } from './pages'

// AUT-14 : la CSP ne bloque rien de légitime (scripts, styles, images, polices).
for (const path of publicPages) {
  test(`AUT-14 : ${path} ne déclenche aucune violation de la CSP`, async ({ page }) => {
    const violations: string[] = []
    page.on('console', (message) => {
      if (message.text().includes('Content Security Policy')) violations.push(message.text())
    })
    await page.goto(path)
    await page.waitForLoadState('networkidle')

    expect(violations).toEqual([])
  })
}
