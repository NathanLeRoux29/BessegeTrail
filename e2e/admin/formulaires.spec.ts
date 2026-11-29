import { expect, test, type BrowserContext, type Page } from '@playwright/test'
import { openEditorSession } from './session'

// Formulaires de chaque page de l'éditeur (#56 à #60) : chaque section se
// modifie, s'affiche dans l'aperçu et s'enregistre. Aucun brouillon n'est publié
// (le site, testé en parallèle, garde le contenu de démonstration).
test.describe.configure({ mode: 'serial' })

let context: BrowserContext
let page: Page

test.beforeAll(async ({ browser }) => {
  ({ context, page } = await openEditorSession(browser, 'formulaires'))
})

test.afterAll(() => context.close())

const preview = () => page.frameLocator('iframe[title="Aperçu de la page avec les modifications en cours"]')
const form = () => page.getByRole('region', { name: 'Formulaire' })
// Déplie une section, sauf si elle l'est déjà (la première l'est à l'ouverture).
async function open(section: string) {
  const toggle = form().getByRole('button', { name: section, exact: true })
  if (await toggle.getAttribute('aria-expanded') !== 'true') await toggle.click()
}
// Champ par son libellé exact, astérisque des champs obligatoires comprise.
const field = (label: string) => form().getByLabel(new RegExp(`^${label}( \\*)?( \\(obligatoire\\))?$`))

// Quitte l'éditeur sans enregistrer : la navigation complète ne passe pas par
// le routeur, Playwright accepte la confirmation du navigateur (EDI-21).
async function leaveWithoutSaving() {
  await page.goto('/')
}

test('accueil : chaque section se modifie et s’affiche dans l’aperçu', async () => {
  await page.goto('/pages/accueil')
  await expect(preview().locator('#accueil')).toBeVisible()

  await open('Bannière')
  await field('Sous-titre').fill('Courir au cœur des Cévennes, en 2027')
  await expect(preview().locator('#accueil')).toContainText('Courir au cœur des Cévennes, en 2027')
  await field('Texte du bouton').fill('Je m’inscris')
  await expect(preview().locator('#accueil')).toContainText('Je m’inscris')
  await form().getByRole('switch', { name: 'Afficher le compte à rebours' }).uncheck()
  await expect(preview().locator('#accueil').getByText('Départ dans')).toHaveCount(0)
  await expect(form().getByRole('group', { name: 'Image de fond' }).locator('img')).toHaveAttribute('src', /banniere/)

  await open('Les épreuves')
  await field('Texte d’introduction').fill('Du trail exigeant à la marche en famille.')
  await expect(preview().locator('#epreuves')).toContainText('Du trail exigeant à la marche en famille.')

  await open('Galerie')
  await field('Titre').fill('En images')
  await expect(preview().locator('#galerie h2')).toHaveText('En images')
  await expect(form().getByRole('group', { name: /^Photos/ }).getByRole('listitem')).not.toHaveCount(0)

  await open('Bénévoles')
  await field('Titre').fill('Rejoignez-nous')
  await field('Texte du bouton').fill('Je donne un coup de main')
  await expect(preview().locator('#benevoles h2')).toHaveText('Rejoignez-nous')
  await expect(preview().locator('#benevoles')).toContainText('Je donne un coup de main')

  await open('Partenaires')
  await field('Titre').fill('Merci à eux')
  await expect(preview().locator('#partenaires h2')).toHaveText('Merci à eux')

  await open('Contact')
  await field('Titre').fill('Une question ?')
  await expect(preview().locator('#contact h2')).toHaveText('Une question ?')
  await expect(form().getByRole('link', { name: 'Header, footer et paramètres' })).toHaveAttribute('href', '/pages/elements-communs')

  await page.getByRole('button', { name: 'Annuler les modifications' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Annuler les modifications' }).click()
})

test('accueil : l’interrupteur de visibilité n’existe que sur les sections masquables', async () => {
  await page.goto('/pages/accueil')

  await expect(form().getByRole('switch', { name: /: (Visible|Masquée)$/ })).toHaveCount(5)
  for (const section of ['Présentation', 'Galerie', 'Bénévoles', 'Partenaires', 'Contact']) {
    await expect(form().getByRole('switch', { name: new RegExp(`^${section} :`) })).toBeVisible()
  }
  await expect(form().getByRole('switch', { name: /^(Bannière|Les épreuves) :/ })).toHaveCount(0)
})

test('accueil : Les épreuves renvoient vers l’éditeur de chaque épreuve', async () => {
  await page.goto('/pages/accueil')
  await open('Les épreuves')
  const links = form().getByRole('list').filter({ hasText: 'La Cévenole' }).getByRole('link')

  await expect(links).toHaveCount(5)
  await expect(links.first()).toContainText('La Cévenole · 40 km')
  await expect(links.first()).toContainText('Visible')

  await links.first().click()
  await expect(page).toHaveURL(/\/pages\/epreuve-trail-40$/)
})

test('accueil : une modification s’enregistre en brouillon', async () => {
  await page.goto('/pages/accueil')
  await open('Bénévoles')
  await field('Texte du bouton').fill('Je deviens bénévole !')

  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()
  await expect(page.getByRole('status', { name: 'État de la page' })).toContainText('Modifications non publiées')

  await page.reload()
  await open('Bénévoles')
  await expect(field('Texte du bouton')).toHaveValue('Je deviens bénévole !')
  await leaveWithoutSaving()
})

test('infos pratiques : l’en-tête, Sur place et la FAQ se modifient', async () => {
  await page.goto('/pages/infos-pratiques')
  await expect(preview().locator('.page-hero h1')).toBeVisible()

  await open('En-tête de la page')
  await field('Titre de la page').fill('Avant le départ')
  await field('Texte d’introduction').fill('Tout ce qu’il faut savoir.')
  await expect(preview().locator('.page-hero h1')).toHaveText('Avant le départ')
  await expect(preview().locator('.page-hero')).toContainText('Tout ce qu’il faut savoir.')

  await open('Sur place')
  const blocks = form().getByRole('group', { name: /^Blocs d’information/ })
  await blocks.getByRole('button', { name: 'Ajouter un bloc' }).click()
  const added = blocks.getByRole('listitem').last()
  await added.getByLabel(/^Icône/).selectOption('Douches')
  await added.getByLabel(/^Titre/).fill('Vestiaires')
  await added.getByLabel(/^Texte/).fill('Douches chaudes au gymnase.')
  await expect(preview().locator('#pratiques')).toContainText('Vestiaires')
  await expect(preview().locator('#pratiques')).toContainText('Douches chaudes au gymnase.')
  await field('Adresse du lieu de départ').fill('Place de la Mairie, 30160 Bessèges')
  await expect(preview().locator('#pratiques address')).toContainText('Place de la Mairie, 30160 Bessèges')

  const rules = form().getByRole('group', { name: 'Règlement (PDF)' })
  const chooser = page.waitForEvent('filechooser')
  await rules.getByRole('button', { name: /^Remplacer/ }).click()
  await (await chooser).setFiles('packages/shared/public/demo/fichiers/reglement-trail-besseges-2027.pdf')
  await expect(rules.getByRole('link')).toHaveAttribute('href', /^\/uploads\/fichiers\/[0-9a-f]+\.pdf$/)
  await expect(preview().locator('#pratiques a[href^="/uploads/fichiers/"]')).toHaveCount(1)

  await open('Questions fréquentes')
  const questions = form().getByRole('group', { name: /^Questions/ })
  await questions.getByRole('listitem').first().getByRole('button', { expanded: false }).first().click()
  await questions.getByRole('listitem').first().getByLabel(/^Question/).fill('Faut-il un certificat médical ?')
  await expect(preview().locator('#faq')).toContainText('Faut-il un certificat médical ?')

  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()
  await expect(page.getByRole('status', { name: 'État de la page' })).toContainText('Modifications non publiées')
  await page.reload()
  await open('En-tête de la page')
  await expect(field('Titre de la page')).toHaveValue('Avant le départ')
})

test('infos pratiques : Sur place et la FAQ ont un interrupteur ; masquer la FAQ la retire de l’aperçu', async () => {
  await page.goto('/pages/infos-pratiques')
  await expect(form().getByRole('switch')).toHaveCount(2)
  await expect(preview().locator('#faq')).toBeAttached()

  await form().getByRole('switch', { name: /^Questions fréquentes :/ }).uncheck()

  await expect(preview().locator('#faq')).toHaveCount(0)
  await leaveWithoutSaving()
})

test('épreuve : informations générales, parcours et liens se modifient et s’enregistrent', async () => {
  await page.goto('/pages/epreuve-trail-13')
  await expect(preview().locator('.race-hero h1')).toHaveText('La Bességeoise')

  await open('Informations générales')
  await field('Nom de l’épreuve').fill('La Petite Cèze')
  await field('Type').selectOption('Randonnée')
  await field('Distance \\(km\\)').fill('14.5')
  await field('Tarif').fill('15 € en ligne')
  await expect(preview().locator('.race-hero h1')).toHaveText('La Petite Cèze')
  await expect(preview().locator('.race-hero .eyebrow')).toHaveText('Randonnée · 14,5 km')
  await expect(preview().locator('.race-aside')).toContainText('15 € en ligne')
  await expect(form().getByRole('group', { name: 'Image de bannière et de carte' }).locator('img')).toBeVisible()

  await open('Parcours')
  await expect(form().getByRole('textbox', { name: 'Description', exact: true })).toBeVisible()
  await expect(form().getByRole('toolbar', { name: 'Mise en forme : Informations complémentaires' })).toBeVisible()
  const gpx = form().getByRole('group', { name: 'Fichier GPX' })
  const chooser = page.waitForEvent('filechooser')
  await gpx.getByRole('button', { name: /^Remplacer/ }).click()
  await (await chooser).setFiles('packages/shared/public/demo/fichiers/trail-13.gpx')
  await expect(gpx.getByRole('link')).toHaveAttribute('href', /^\/uploads\/fichiers\/[0-9a-f]+\.gpx$/)
  await expect(preview().locator('.race-aside a[href^="/uploads/fichiers/"]')).toHaveCount(1)

  await open('Inscription et résultats')
  await field('Lien d’inscription').fill('https://inscription.example.org/petite-ceze')
  await field('Lien des résultats').fill('https://resultats.example.org/petite-ceze')
  await expect(preview().locator('.race-aside').getByRole('link', { name: /^S’inscrire/ })).toHaveAttribute('href', 'https://inscription.example.org/petite-ceze')
  await expect(preview().locator('.race-aside').getByRole('link', { name: /^Voir les résultats/ })).toHaveAttribute('href', 'https://resultats.example.org/petite-ceze')

  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()
  await expect(page.getByRole('status', { name: 'État de la page' })).toContainText('Modifications non publiées')
  await page.reload()
  await open('Informations générales')
  await expect(field('Nom de l’épreuve')).toHaveValue('La Petite Cèze')
})

test('épreuve : l’interrupteur masque l’épreuve, signalé dans l’aperçu', async () => {
  await page.goto('/pages/epreuve-randonnee')
  await expect(form().getByRole('switch')).toHaveCount(1)
  await expect(preview().locator('.preview-notice')).toHaveCount(0)

  await form().getByRole('switch', { name: /^Informations générales :/ }).uncheck()

  await expect(preview().getByText('Épreuve masquée : sa page n’est pas accessible sur le site et elle n’apparaît pas dans les cartes de l’accueil.')).toBeVisible()
  await expect(form().getByText('Cette épreuve est masquée : elle n’apparaîtra pas sur le site.')).toBeVisible()
  await leaveWithoutSaving()
})

test('EDI-03 : header, footer et paramètres s’éditent avec l’accueil en aperçu', async () => {
  await page.goto('/pages/elements-communs')
  await expect(preview().locator('#accueil')).toBeVisible()
  await expect(form().locator('[data-section-title]')).toHaveText(['Paramètres généraux', 'Header', 'Footer'])

  await field('Nom de l’événement').fill('Trail des Cévennes')
  await expect(preview().locator('#accueil h1')).toHaveText('Trail des Cévennes')

  await open('Header')
  await field('Titre du site').fill('Trail Bessèges')
  await expect(preview().locator('.site-header')).toContainText('Trail Bessèges')
  await expect(form().getByRole('group', { name: 'Logo' }).locator('img')).toBeVisible()

  await open('Footer')
  await field('Nom de l’association').fill('Les Amis du Trail')
  await expect(preview().locator('.site-footer')).toContainText('Les Amis du Trail')

  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()
  await expect(page.getByRole('status', { name: 'État de la page' })).toContainText('Modifications non publiées')
  await page.reload()
  await open('Footer')
  await expect(field('Nom de l’association')).toHaveValue('Les Amis du Trail')
})

test('éléments communs : changer la date de départ met à jour le compte à rebours de l’aperçu', async () => {
  await page.goto('/pages/elements-communs')
  const spoken = preview().locator('#accueil .countdown .visually-hidden')
  const days = async () => Number((await spoken.textContent())?.match(/(\d+) jours?/)?.[1])
  await expect(spoken).toContainText('Départ dans')
  const before = await days()

  await field('Date et heure du premier départ').fill('2030-04-17T09:00')

  await expect.poll(days).toBeGreaterThan(before + 365)
  await leaveWithoutSaving()
})

test('éléments communs : un lien de menu vers /infos-pratiques#faq s’affiche dans le header de l’aperçu', async () => {
  await page.goto('/pages/elements-communs')
  await open('Header')
  const menu = form().getByRole('group', { name: /^Menu/ })

  await menu.getByRole('button', { name: 'Ajouter un lien' }).click()
  const added = menu.getByRole('listitem').last()
  await added.getByLabel(/^Libellé/).fill('Questions')
  await added.getByLabel(/^Destination/).fill('/infos-pratiques#faq')

  await expect(preview().locator('.site-header a[href="/infos-pratiques#faq"]').filter({ hasText: 'Questions' })).toHaveCount(1)
  await expect(added.getByLabel(/^Destination/)).toHaveAttribute('list', /-suggestions$/)
  await leaveWithoutSaving()
})

test('pages légales : le titre et le texte se modifient, s’affichent dans l’aperçu et s’enregistrent', async () => {
  await page.goto('/pages/mentions-legales')
  await expect(preview().locator('.legal-hero h1')).toHaveText('Mentions légales')

  await field('Titre').fill('Informations légales')
  await expect(preview().locator('.legal-hero h1')).toHaveText('Informations légales')
  const text = form().getByRole('textbox', { name: 'Texte', exact: true })
  await text.click()
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.press('Enter')
  await form().getByRole('toolbar', { name: 'Mise en forme : Texte' }).getByRole('button', { name: 'Intertitre' }).click()
  await page.keyboard.type('Crédits photos')
  // La page légale rend les intertitres en h2 (sous son h1).
  await expect(preview().locator('.legal-body h2').last()).toHaveText('Crédits photos')

  await page.getByRole('button', { name: 'Enregistrer le brouillon' }).click()
  await expect(page.getByRole('status', { name: 'État de la page' })).toContainText('Modifications non publiées')
  await page.reload()
  await expect(field('Titre')).toHaveValue('Informations légales')
  await expect(form().getByRole('textbox', { name: 'Texte', exact: true }).locator('h3').last()).toHaveText('Crédits photos')

  // Confidentialité : même formulaire ; son enregistrement est couvert par publication.spec.
  await page.goto('/pages/confidentialite')
  await field('Titre').fill('Vos données')
  await expect(preview().locator('.legal-hero h1')).toHaveText('Vos données')
  await expect(form().getByRole('toolbar', { name: 'Mise en forme : Texte' })).toBeVisible()
  await leaveWithoutSaving()
})
