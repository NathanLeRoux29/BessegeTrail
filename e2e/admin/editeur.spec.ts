import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { openEditorSession } from './session'

// Écran d'édition d'une page (spec 06), sur un écran d'ordinateur de 1280 px.
test.describe.configure({ mode: 'serial' })

let context: BrowserContext
let page: Page

test.beforeAll(async ({ browser }) => {
  ({ context, page } = await openEditorSession(browser, 'editeur'))
})

test.afterAll(() => context.close())

const preview = () => page.frameLocator('iframe[title="Aperçu de la page avec les modifications en cours"]')

test('EDI-01 : l’aperçu à gauche (environ 60 %), le formulaire à droite, à 1280 px', async () => {
  await page.goto('/pages/accueil')

  const preview = await page.getByRole('region', { name: 'Aperçu' }).boundingBox()
  const form = await page.getByRole('region', { name: 'Formulaire' }).boundingBox()
  expect(preview!.x + preview!.width).toBeLessThanOrEqual(form!.x + 1)
  expect(preview!.width / (preview!.width + form!.width)).toBeGreaterThan(0.55)
  expect(preview!.width / (preview!.width + form!.width)).toBeLessThan(0.65)
  expect(preview!.y).toBe(form!.y)
})

test('EDI-02 : les sections dans l’ordre d’affichage, une seule dépliée à la fois', async () => {
  await page.goto('/pages/accueil')
  const form = page.getByRole('region', { name: 'Formulaire' })

  await expect(form.locator('[data-section-title]')).toHaveText(['Bannière', 'Présentation', 'Les épreuves', 'Galerie', 'Bénévoles', 'Partenaires', 'Contact'])
  await expect(form.getByRole('button', { name: 'Bannière' })).toHaveAttribute('aria-expanded', 'true')

  await form.getByRole('button', { name: 'Galerie' }).click()

  await expect(form.getByRole('button', { name: 'Galerie' })).toHaveAttribute('aria-expanded', 'true')
  await expect(form.locator('[aria-expanded="true"]')).toHaveCount(1)
  await expect(form.getByRole('button', { name: 'Bannière' })).toHaveAttribute('aria-expanded', 'false')
})

test('EDI-02 : une section dépliée se replie d’un second clic', async () => {
  await page.goto('/pages/infos-pratiques')
  const form = page.getByRole('region', { name: 'Formulaire' })

  await form.getByRole('button', { name: 'En-tête de la page' }).click()

  await expect(form.locator('[aria-expanded="true"]')).toHaveCount(0)
})

test('EDI-02 : chaque page a ses sections (épreuve)', async () => {
  await page.goto('/pages/epreuve-trail-13')

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Trail 13 km')
  await expect(page.getByText('Épreuve', { exact: true })).toBeVisible()
  await expect(page.getByRole('region', { name: 'Formulaire' }).locator('[data-section-title]')).toHaveText(['Informations générales', 'Parcours', 'Inscription et résultats'])
})

test('EDI-04 : l’aperçu affiche la page avec les composants du site', async () => {
  await page.goto('/pages/accueil')

  await expect(preview().getByRole('heading', { level: 1 })).toHaveText('Trail de Bessèges')
  await expect(preview().locator('footer')).toBeAttached()
})

test('EDI-05 : une saisie met à jour l’aperçu en moins d’une seconde, sans enregistrer', async () => {
  await page.goto('/pages/accueil')
  const form = page.getByRole('region', { name: 'Formulaire' })
  await form.getByRole('button', { name: 'Présentation' }).click()
  await expect(preview().locator('#presentation h2')).toHaveText('L’événement')

  await form.getByLabel(/^Titre/).fill('Notre premier trail')

  await expect(preview().locator('#presentation h2')).toHaveText('Notre premier trail', { timeout: 1000 })
  const block = await (await page.request.get('/api/blocks/home.presentation')).json()
  expect(block.draft).toBeNull()
})

test('EDI-09 : un clic sur un lien de l’aperçu ne navigue pas', async () => {
  await page.goto('/pages/accueil')
  await expect(preview().locator('#presentation h2')).toBeVisible()

  await preview().locator('#epreuves a').first().click()
  await preview().locator('#accueil').getByRole('link', { name: /S’inscrire/ }).click()
  await page.waitForTimeout(500)

  expect(page.frames().map(frame => new URL(frame.url()).pathname)).toEqual(['/pages/accueil', '/apercu/accueil'])
  expect(context.pages()).toHaveLength(1)
})

test('EDI-06 : l’aperçu bascule entre la largeur ordinateur (1280 px) et mobile (390 px)', async () => {
  await page.goto('/pages/accueil')
  await expect(preview().locator('#presentation h2')).toBeVisible()
  const sizes = page.getByRole('group', { name: 'Taille de l’aperçu' })
  const width = () => page.frame({ url: /\/apercu\/accueil$/ })!.evaluate(() => window.innerWidth)

  await expect(sizes.getByRole('button', { name: 'Ordinateur' })).toHaveAttribute('aria-pressed', 'true')
  expect(await width()).toBe(1280)
  const desktop = await page.locator('iframe').boundingBox()
  expect(desktop!.width).toBeLessThan(1280)

  await sizes.getByRole('button', { name: 'Mobile' }).click()

  await expect(sizes.getByRole('button', { name: 'Mobile' })).toHaveAttribute('aria-pressed', 'true')
  await expect.poll(width).toBe(390)
})

test('EDI-07 : déplier une section fait défiler l’aperçu jusqu’à elle et la met en évidence', async () => {
  await page.goto('/pages/accueil')
  await expect(preview().locator('#galerie h2')).toBeAttached()

  await page.getByRole('region', { name: 'Formulaire' }).getByRole('button', { name: 'Galerie' }).click()

  await expect(preview().getByText('En cours de modification : Galerie')).toBeVisible()
  await expect.poll(() => preview().locator('#galerie').evaluate(element => element.getBoundingClientRect().top)).toBeLessThan(200)
  await expect(preview().locator('#galerie h2')).toBeInViewport()

  await page.getByRole('group', { name: 'Taille de l’aperçu' }).getByRole('button', { name: 'Mobile' }).click()

  await expect(preview().locator('#galerie h2')).toBeInViewport()
  await page.getByRole('group', { name: 'Taille de l’aperçu' }).getByRole('button', { name: 'Ordinateur' }).click()
})

test('EDI-08 : un clic sur la FAQ dans l’aperçu déplie le formulaire de la FAQ', async () => {
  await page.goto('/pages/infos-pratiques')
  const form = page.getByRole('region', { name: 'Formulaire' })
  await expect(form.getByRole('button', { name: 'En-tête de la page' })).toHaveAttribute('aria-expanded', 'true')

  await preview().locator('#faq h2').click()

  await expect(form.getByRole('button', { name: 'Questions fréquentes' })).toHaveAttribute('aria-expanded', 'true')
  await expect(form.getByRole('button', { name: 'En-tête de la page' })).toHaveAttribute('aria-expanded', 'false')
  await expect(preview().getByText('En cours de modification : Questions fréquentes')).toBeVisible()
})

test('EDI-11 : l’erreur s’affiche sous le champ et le bouton « Enregistrer » indique le nombre d’erreurs', async () => {
  await page.goto('/pages/accueil')
  const form = page.getByRole('region', { name: 'Formulaire' })
  await form.getByRole('button', { name: 'Présentation' }).click()
  const title = form.getByLabel(/^Titre/)

  await title.fill('')

  await expect(title).toHaveAttribute('aria-invalid', 'true')
  await expect(title).toHaveAccessibleDescription('Ce champ est obligatoire')
  await expect(page.getByRole('button', { name: 'Enregistrer (1 erreur)' })).toBeVisible()
  await expect(form.getByRole('button', { name: 'Présentation' })).toContainText('1 erreur')

  await title.fill('L’événement')

  await expect(title).not.toHaveAttribute('aria-invalid')
  await expect(page.getByRole('button', { name: 'Enregistrer le brouillon' })).toBeVisible()
})

test('EDI-12 : l’interrupteur « Visible / Masquée » masque la section dans l’aperçu', async () => {
  await page.goto('/pages/accueil')
  await expect(preview().locator('#galerie')).toBeAttached()
  const toggle = page.getByRole('switch', { name: /^Galerie/ })
  await expect(toggle).toBeChecked()

  await toggle.uncheck()

  await expect(preview().locator('#galerie')).toHaveCount(0)
  await expect(page.getByRole('switch', { name: 'Galerie : Masquée' })).not.toBeChecked()
  await page.getByRole('region', { name: 'Formulaire' }).getByRole('button', { name: 'Galerie' }).click()
  await expect(page.getByText('Cette section est masquée : elle n’apparaîtra pas sur le site.')).toBeVisible()

  await toggle.check()

  await expect(preview().locator('#galerie')).toBeAttached()
})

test('EDI-12 : chaque épreuve a son interrupteur, les sections non masquables n’en ont pas', async () => {
  await page.goto('/pages/epreuve-randonnee')
  await expect(page.getByRole('switch')).toHaveCount(1)
  await expect(page.getByRole('switch', { name: /^Informations générales/ })).toBeChecked()

  await page.goto('/pages/elements-communs')
  await expect(page.getByRole('switch')).toHaveCount(0)
})

test('EDI-13 : ajouter, supprimer avec confirmation, monter et descendre un élément de liste', async () => {
  await page.goto('/pages/accueil')
  const form = page.getByRole('region', { name: 'Formulaire' })
  await form.getByRole('button', { name: 'Partenaires' }).click()
  const list = form.getByRole('group', { name: /^Partenaires/ })
  const names = () => list.getByRole('listitem').locator('[data-item-title]')
  await expect(names()).toHaveText(['Mairie de Bessèges', 'Cévennes Sport', 'Boulangerie du Pont', 'Gard Rando', 'Caves de la Cèze', 'Pharmacie Centrale'])
  await expect(list).toContainText('6 / 40')

  await list.getByRole('button', { name: 'Descendre : Mairie de Bessèges' }).click()
  await expect(names().first()).toHaveText('Cévennes Sport')
  await expect(list.getByRole('button', { name: 'Descendre : Mairie de Bessèges' })).toBeFocused()
  await list.getByRole('button', { name: 'Monter : Mairie de Bessèges' }).click()
  await expect(names().first()).toHaveText('Mairie de Bessèges')
  await expect(list.getByRole('button', { name: 'Monter : Cévennes Sport' })).toBeEnabled()
  await expect(list.getByRole('button', { name: 'Monter : Mairie de Bessèges' })).toBeDisabled()
  await expect(list.getByRole('button', { name: 'Descendre : Pharmacie Centrale' })).toBeDisabled()

  await list.getByRole('button', { name: 'Ajouter un partenaire' }).click()
  await expect(names()).toHaveCount(7)
  await expect(list).toContainText('7 / 40')
  await expect(list.getByRole('listitem').last().getByLabel(/^Nom/)).toBeFocused()
  await list.getByRole('listitem').last().getByLabel(/^Nom/).fill('Café du Centre')
  await expect(names().last()).toHaveText('Café du Centre')

  await list.getByRole('button', { name: 'Supprimer : Gard Rando' }).click()
  const dialog = page.getByRole('dialog', { name: 'Supprimer ce partenaire ?' })
  await expect(dialog).toContainText('« Gard Rando »')
  await dialog.getByRole('button', { name: 'Annuler' }).click()
  await expect(dialog).toBeHidden()
  await expect(names()).toHaveCount(7)
  await expect(preview().locator('#partenaires img[alt="Gard Rando"]')).toHaveCount(1)

  await list.getByRole('button', { name: 'Supprimer : Gard Rando' }).click()
  await page.getByRole('dialog', { name: 'Supprimer ce partenaire ?' }).getByRole('button', { name: 'Supprimer' }).click()
  await expect(names()).toHaveCount(6)
  await expect(names()).not.toContainText(['Gard Rando'])
  await expect(preview().locator('#partenaires img[alt="Gard Rando"]')).toHaveCount(0)
})

test('EDI-14 : un champ image affiche sa miniature, « Remplacer », le texte alternatif et une barre de progression', async () => {
  await page.goto('/pages/accueil')
  const form = page.getByRole('region', { name: 'Formulaire' })
  await form.getByRole('button', { name: 'Présentation' }).click()
  const image = form.getByRole('group', { name: 'Image (facultative)' })
  await expect(image.locator('img')).toHaveAttribute('src', /^\/demo\/images\/presentation-960\.webp$/)
  await expect(image.getByLabel(/^Texte alternatif/)).toHaveValue('Coureur sur une route de montagne, au bord d’un lac')

  // Réponse retardée : la barre de progression reste visible pendant l'envoi.
  await page.route('**/api/uploads/image', async (route) => {
    await new Promise(resolve => setTimeout(resolve, 1000))
    await route.continue()
  })
  const chooser = page.waitForEvent('filechooser')
  await image.getByRole('button', { name: /^Remplacer/ }).click()
  await (await chooser).setFiles('packages/shared/public/demo/images/benevoles-960.webp')

  await expect(image.getByRole('progressbar')).toBeVisible()
  await expect(image.getByRole('progressbar')).toBeHidden()
  await expect(image.locator('img')).toHaveAttribute('src', /^\/uploads\/images\/[0-9a-f]+-960\.webp$/)
  await expect(preview().locator('#presentation img')).toHaveAttribute('src', /^\/uploads\/images\//)
  await expect(image.getByLabel(/^Texte alternatif/)).toHaveValue('Coureur sur une route de montagne, au bord d’un lac')
  await page.unroute('**/api/uploads/image')
})

test('EDI-14 : un fichier refusé affiche son erreur sous le champ', async () => {
  await page.goto('/pages/accueil')
  const form = page.getByRole('region', { name: 'Formulaire' })
  await form.getByRole('button', { name: 'Présentation' }).click()
  const image = form.getByRole('group', { name: 'Image (facultative)' })

  const chooser = page.waitForEvent('filechooser')
  await image.getByRole('button', { name: /^Remplacer/ }).click()
  await (await chooser).setFiles('packages/shared/public/demo/fichiers/trail-40.gpx')

  await expect(image.getByRole('alert')).toHaveText('Format non accepté : JPEG, PNG ou WebP')
  await expect(image.locator('img')).toHaveAttribute('src', /^\/demo\//)
})

test('EDI-15 : le texte mis en forme n’a que gras, italique, lien, listes et titre', async () => {
  await page.goto('/pages/accueil')
  const form = page.getByRole('region', { name: 'Formulaire' })
  await form.getByRole('button', { name: 'Présentation' }).click()
  const toolbar = form.getByRole('toolbar', { name: 'Mise en forme : Texte' })
  await expect(toolbar.getByRole('button')).toHaveCount(6)

  const editor = form.getByRole('textbox', { name: 'Texte', exact: true })
  await editor.click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Départ à 8 heures')
  await page.keyboard.press('ControlOrMeta+a')
  await toolbar.getByRole('button', { name: 'Gras' }).click()

  await expect(preview().locator('#presentation strong')).toHaveText('Départ à 8 heures')
})

test('une page inconnue de l’éditeur répond 404', async () => {
  const response = await page.goto('/pages/inconnue')

  expect(response?.status()).toBe(404)
})
