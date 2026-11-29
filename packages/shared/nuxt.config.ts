import { fileURLToPath } from 'node:url'

// Layer partagé : étendu par apps/site et apps/admin.
export default defineNuxtConfig({
  app: {
    head: {
      // Site en français uniquement (lu par les lecteurs d'écran).
      htmlAttrs: { lang: 'fr' },
    },
  },
  // Thème (spec 04) : jetons, polices et styles de base, identiques dans les deux
  // apps (THM-05). Chemin absolu : « ~ » désignerait le dossier de l'app.
  css: [fileURLToPath(new URL('./app/assets/css/main.css', import.meta.url))],
  runtimeConfig: {
    // Nom du service, défini par chaque app (« site » ou « admin »).
    appName: '',
    // Version publiée (DEP-13), fournie par l'image Docker via NUXT_APP_VERSION.
    appVersion: 'dev',
    // Base SQLite du contenu (NUXT_DATABASE_PATH) : /data/bessege.sqlite dans les
    // images et Compose, .data/ à la racine du dépôt sans Docker.
    databasePath: fileURLToPath(new URL('../../.data/bessege.sqlite', import.meta.url)),
    // Fichiers envoyés depuis l'admin (NUXT_UPLOADS_DIR) : /uploads dans les images
    // et Compose, .data/uploads à la racine du dépôt sans Docker.
    uploadsDir: fileURLToPath(new URL('../../.data/uploads', import.meta.url)),
    public: {
      // Statistiques de visite du site (SOC-26), en production seulement :
      // NUXT_PUBLIC_UMAMI_HOST (https://stats.trail-besseges.fr) et
      // NUXT_PUBLIC_UMAMI_WEBSITE_ID. Vides : aucun script, CSP inchangée.
      umamiHost: '',
      umamiWebsiteId: '',
    },
  },
  // Schémas et contenu de démo des blocs (spec 05), importés par les deux apps.
  // « #shared » désigne le dossier shared/ de chaque app, pas celui du layer.
  alias: {
    '#bessege/content': fileURLToPath(new URL('./shared/content', import.meta.url)),
  },
  nitro: {
    // SOC-14 : JavaScript, CSS et SVG précompressés (gzip, brotli) au build, servis
    // compressés aux navigateurs qui les acceptent.
    compressPublicAssets: true,
  },
})
