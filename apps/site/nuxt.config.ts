export default defineNuxtConfig({
  extends: ['../../packages/shared'],
  devtools: { enabled: false },
  app: {
    head: { title: 'Trail de Bessèges' },
  },
  runtimeConfig: {
    appName: 'site',
    public: {
      // Domaine public du site (NUXT_PUBLIC_SITE_URL), pour les URL canoniques et
      // Open Graph (SOC-22). Vide : adresse de la requête.
      siteUrl: '',
    },
  },
  compatibilityDate: '2026-10-01',
})
