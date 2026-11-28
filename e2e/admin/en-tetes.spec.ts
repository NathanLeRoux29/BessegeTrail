import { expect, test } from '@playwright/test'

test('AUT-15 : l’admin ne s’affiche pas dans un cadre d’une autre origine', async ({ page }) => {
  // Le site public (autre port, donc autre origine) tente d'afficher l'admin.
  await page.goto('http://127.0.0.1:14000/')
  await page.evaluate(() => {
    const frame = document.createElement('iframe')
    frame.src = 'http://127.0.0.1:14001/connexion'
    frame.id = 'cadre-admin'
    document.body.append(frame)
  })
  await page.waitForTimeout(1500)

  const adminFrame = page.frames().find(frame => frame.url().includes('14001'))
  expect(adminFrame).toBeUndefined()
})

test('AUT-14 : la page de connexion ne déclenche aucune violation de la CSP', async ({ page }) => {
  const violations: string[] = []
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) violations.push(message.text())
  })
  await page.goto('/connexion')
  await page.getByLabel('Adresse e-mail').fill('x@y.fr')

  expect(violations).toEqual([])
})
