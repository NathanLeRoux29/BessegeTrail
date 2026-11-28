// Contenu de la session d'un éditeur (nuxt-auth-utils).
declare module '#auth-utils' {
  interface User {
    id: number
    name: string
    email: string
  }

  interface UserSession {
    // Mot de passe temporaire à changer avant d'aller plus loin (AUT-03).
    mustChangePassword?: boolean
  }

  // Côté serveur seulement : comparée à la base pour révoquer une session (AUT-09).
  interface SecureSessionData {
    sessionVersion: number
  }
}

export {}
