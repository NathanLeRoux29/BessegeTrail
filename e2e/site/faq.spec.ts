import { expect, test } from '@playwright/test'

test.describe('sans JavaScript', () => {
  test.use({ javaScriptEnabled: false })

  test('INF-11 : une question de la FAQ se déplie au clavier', async ({ page }) => {
    await page.goto('/infos-pratiques')
    const question = page.locator('#faq details').first()
    const summary = question.locator('summary')

    await expect(question).not.toHaveAttribute('open')
    await summary.focus()
    await page.keyboard.press('Enter')

    await expect(question).toHaveAttribute('open', '')
    await expect(question.locator('.rich-text')).toBeVisible()
  })
})
