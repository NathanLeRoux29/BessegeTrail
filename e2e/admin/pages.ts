// Pages de l'admin protégées par la session (AUT-11), parcourues par axe-core une
// fois connecté (EDI-24). Chaque nouvelle page s'ajoute ici.
export const protectedPages = ['/', '/mon-compte', '/mot-de-passe', '/pages/accueil', '/apercu/accueil']

// Pages accessibles une fois le mot de passe temporaire changé.
export const editorPages = ['/', '/mon-compte', '/pages/accueil', '/pages/infos-pratiques', '/pages/epreuve-trail-40', '/pages/mentions-legales', '/pages/elements-communs', '/apercu/accueil', '/apercu/epreuve-trail-40']
