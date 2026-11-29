import { fileURLToPath } from 'node:url'
import { readMigrationFiles } from 'drizzle-orm/migrator'

const migrationsFolder = fileURLToPath(new URL('../../packages/shared/server/database/migrations', import.meta.url))

export default defineNuxtConfig({
  extends: ['../../packages/shared'],
  // Session des éditeurs : cookie scellé (AUT-07).
  modules: ['nuxt-auth-utils'],
  devtools: { enabled: false },
  app: {
    head: { title: 'Back-office · Trail de Bessèges' },
  },
  // Styles propres au back-office, après le thème commun du layer.
  css: [fileURLToPath(new URL('./app/assets/css/admin.css', import.meta.url))],
  runtimeConfig: {
    appName: 'admin',
    // AUT-07 : cookie scellé, HttpOnly, Secure, SameSite=Strict, 7 jours (prolongé
    // à chaque requête). Scellé avec le secret de l'app : NUXT_APP_SECRET
    // (32 caractères au moins), jamais versionné (AUT-18).
    // DSH-02 : santé du site public vue depuis l'admin (NUXT_SITE_HEALTH_URL),
    // par le réseau Docker (http://site:3000/api/health). Vide : l'adresse publique.
    siteHealthUrl: '',
    // DSH-03 : état écrit par la sauvegarde nocturne (NUXT_BACKUP_STATUS_PATH, DEP-28).
    backupStatusPath: fileURLToPath(new URL('../../.data/backup-status.json', import.meta.url)),
    // DSH-06 à DSH-09 : API d'Umami, lue par le serveur de l'admin (en Docker,
    // http://umami:3000) : NUXT_UMAMI_URL, NUXT_UMAMI_USERNAME, NUXT_UMAMI_PASSWORD
    // (secret), NUXT_UMAMI_WEBSITE_ID. Vides : « Statistiques indisponibles ».
    umamiUrl: '',
    umamiUsername: '',
    umamiPassword: '',
    umamiWebsiteId: '',
    public: {
      // Adresse du site public, pour « Voir le site » (NUXT_PUBLIC_SITE_URL).
      siteUrl: '',
    },
    session: {
      name: 'bessege-admin',
      maxAge: 60 * 60 * 24 * 7,
      cookie: { httpOnly: true, secure: true, sameSite: 'strict' },
    },
  },
  compatibilityDate: '2026-10-01',
  nitro: {
    // Migrations lues au build et intégrées au code compilé : l'image n'a aucun
    // dossier de migrations à embarquer (CNT-26).
    virtual: {
      '#bessege/migrations': () => `export default ${JSON.stringify(readMigrationFiles({ migrationsFolder }))}`,
    },
  },
})
