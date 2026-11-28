// Lighthouse CI (SOC-14) : score mobile d'au moins 90 en performance,
// accessibilité, bonnes pratiques et SEO, sur l'accueil et une page d'épreuve,
// avec le contenu de démo. Mesuré sur les images de production lancées par
// docker/compose.e2e.yaml (site sur le port 14000). Rapports HTML dans
// .lighthouseci/ (non publiés en ligne).
module.exports = {
  ci: {
    collect: {
      url: ['http://127.0.0.1:14000/', 'http://127.0.0.1:14000/epreuves/trail-40'],
      // Trois passages par page : le score retenu est la médiane.
      numberOfRuns: 3,
      settings: {
        // Profil mobile par défaut de Lighthouse (écran, processeur et réseau ralentis).
        chromeFlags: '--no-sandbox --headless=new',
      },
    },
    assert: {
      assertions: {
        'categories:performance': ['error', { minScore: 0.9 }],
        'categories:accessibility': ['error', { minScore: 0.9 }],
        'categories:best-practices': ['error', { minScore: 0.9 }],
        'categories:seo': ['error', { minScore: 0.9 }],
      },
    },
    upload: {
      target: 'filesystem',
      outputDir: '.lighthouseci',
    },
  },
}
