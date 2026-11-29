# CLAUDE.md

Site du **Trail de Bessèges** (1re édition le 17 avril 2027) : un site public et un
back-office qui modifie le contenu de sections prédéfinies. Mise en ligne visée :
1er janvier 2027, développement à temps partiel. **Aller au plus simple.**

## Règles de collaboration

- **Git : l'utilisateur lance lui-même toutes les commandes qui écrivent** (add,
  commit, branch, checkout, merge, push, tag). Proposer seulement le titre du
  commit (et un corps si utile). Les commandes en lecture (status, log, diff) sont
  autorisées.
- Toute action visible sur GitHub (issues, labels, milestones, PR, réglages) est
  présentée à l'utilisateur et attend son accord explicite.
- Signaler le flou ou les contradictions, et proposer une alternative quand une
  fonctionnalité coûte cher pour peu de valeur.
- Rédiger en français : docs, issues, messages de commit, textes de l'interface,
  commentaires. Identifiants de code en anglais.

## Sources de vérité

| Quoi | Où |
|---|---|
| Décisions de cadrage, architecture, coûts | `docs/cadrage.md` |
| Comportement attendu, critères d'acceptation | `docs/specs/` (index : `docs/specs/README.md`) |
| Rendu visuel attendu | `docs/maquettes/` (`python3 -m http.server -d docs/maquettes 8000`) |
| Travail à faire | Issues GitHub, créées avec les templates de `.github/ISSUE_TEMPLATE/` |

Chaque critère d'acceptation a un identifiant stable (`ACC-15`, `DEP-06`…). Les
issues, les tests et les PR citent ces identifiants. Si l'implémentation doit
s'écarter d'une spec, mettre la spec à jour dans la même PR.

## Architecture cible

```
apps/site         Nuxt 4, site public. Lit la base en lecture seule. Aucune route d'écriture.
apps/admin        Nuxt 4, back-office. Authentification, écriture, envoi de fichiers, migrations.
packages/shared   Layer Nuxt : composants de sections, thème, schémas Zod, contenu de démo.
docker/           Dockerfiles, Compose (dev et prod), Caddyfile.
docs/             Cadrage, specs, maquettes, exploitation.
```

- Le back-office importe les **mêmes composants** que le site : l'aperçu est le
  rendu réel. Ne jamais dupliquer un composant de section dans `apps/admin`.
- Les composants de section reçoivent leur contenu **par props** : ils ne lisent
  jamais la base. Les pages du site le prennent dans `usePublishedContent()`
  (route `GET /api/content`, versions publiées seulement, sans cache, CNT-08 et
  CNT-11) ; l'aperçu de l'admin leur passe les brouillons.
- Une page de sections (accueil : `HomePage`) est un composant du layer qui
  reçoit tout le contenu ; la page du site ne fait que le lui passer. Les sections
  à rendre, leur ancre et leur fond alterné viennent de `shownSections`
  (`shared/content/sections.ts`, ACC-01 à ACC-04), leur cadre (`id`, `h2`, fond)
  de `PageSection`.
- Un bloc de contenu = une clé + un schéma Zod dans `packages/shared`, utilisé à la
  fois pour valider (admin) et pour typer le rendu (site). Schémas dans
  `packages/shared/shared/content/` (`blocks.ts`, types de champs dans
  `fields.ts`) ; limites lues par `z.toJSONSchema()`. Tout champ a une valeur par
  défaut (CNT-30) ; un champ facultatif vide n'est pas affiché ; les liens externes
  passent par `externalUrl` (https/mailto), les fichiers par `localPath`.

## Commandes

Node 24 (`.nvmrc`) et pnpm 12 (champ `packageManager`). Depuis la racine :

| Commande | Effet |
|---|---|
| `pnpm install` | Installe les dépendances, génère les types Nuxt (`.nuxt/`) et active le hook `commit-msg` (husky) |
| `pnpm dev` | `docker compose up` : site (3000) et admin (3001) en Docker, rechargement à chaud |
| `docker compose --profile stats up` | Idem, avec Umami (3002) et sa base PostgreSQL |
| `pnpm dev:site` / `pnpm dev:admin` | Lance le site (port 3000) ou l'admin (port 3001) sans Docker |
| `pnpm lint` / `pnpm lint:fix` | ESLint sur tout le dépôt (mise en forme comprise, pas de Prettier) |
| `pnpm typecheck` | `nuxt typecheck` sur les deux apps (layer inclus), puis `tsc` sur le reste (tests, e2e, configs) |
| `pnpm test` | Vitest dans les trois paquets (couverture minimale 80 %) et tests du dépôt (`test/`) |
| `pnpm test:e2e` | Construit les images, les démarre (`docker/compose.e2e.yaml`, ports 14000 et 14001) et lance Playwright avec axe-core |
| `pnpm test:lighthouse` | Construit les images, les démarre et lance Lighthouse CI (score mobile ≥ 90, SOC-14) ; rapports HTML dans `.lighthouseci/` |
| `pnpm test:docker` | Vérifie les images Docker (DEP-01, AUT-19) et l'environnement Compose (DEP-02). Lent, Docker requis |
| `pnpm admin:user create --email … --name …` | Crée un compte éditeur et affiche son mot de passe temporaire (aussi `reset-password`, `disable`). En production : `docker compose exec admin node .output/server/cli/admin-user.mjs …` |
| `pnpm db:generate` | Écrit la migration Drizzle qui suit une modification du schéma (`packages/shared/server/database/schema.ts`) |
| `BESSEGE_SERVER=deploy@… pnpm content:pull` | Charge dans le Docker local une copie du contenu de prod, sans comptes (DEP-34) |
| `pnpm content:reset` | Revient au contenu de démonstration, comptes locaux gardés |
| `docker build --file docker/app.Dockerfile --build-arg APP=site --tag bessege/site .` | Construit l'image d'une app (`APP=site` ou `admin`) |

Avant de proposer un commit : `pnpm lint && pnpm typecheck && pnpm test`, plus
`pnpm test:e2e` (et `pnpm test:lighthouse` pour l'accueil ou une page d'épreuve) si une page change, et `pnpm test:docker` si `docker/`, une
dépendance ou la configuration d'une app change.

- Versions communes dans le `catalog` de `pnpm-workspace.yaml` (`"nuxt": "catalog:"`).
- Une dépendance qui doit exécuter un script d'installation s'ajoute à
  `allowBuilds` dans `pnpm-workspace.yaml` (pnpm les bloque par défaut).
- TypeScript reste en 6.x tant que `vue-tsc` ne prend pas en charge TypeScript 7.
- Tests d'intégration d'une app : `@nuxt/test-utils/e2e` (`setup` construit et
  démarre l'app), dans `test/*.test.ts` (projet `integration`) ; composables du
  site et composants de l'éditeur dans `test/nuxt/` (projet `nuxt`, import
  explicite : pas d'auto-import dans les tests). Tests du layer : fonctions pures dans `test/*.test.ts` (Vitest
  seul, projet `unit`), composants dans `test/nuxt/*.test.ts` (environnement
  `nuxt`, `mountSuspended`, projet `nuxt`).
- Tests de bout en bout : `e2e/site/` et `e2e/admin/` (un projet Playwright par
  app), sur les images de production. L'admin y remplit la base avec le contenu
  de démo, que le site lit (volume `data` partagé). Chaque page passe par
  `expectNoSeriousViolations` (`e2e/axe.ts`). **Toute nouvelle page du site
  s'ajoute à `e2e/site/pages.ts`** : `accessibilite.spec.ts` y vérifie le socle
  (SOC-10, 11, 15 à 17, 19, 20 : débordement, cibles de 44 px, titres, focus…).
- Admin : toute page demande une session (`app/middleware/auth.global.ts`) et
  s'ajoute à `e2e/admin/pages.ts` ; toute route `server/api` répond 401 sans session
  (`server/middleware/session.ts`, vérifié pour chaque fichier par
  `apps/admin/test/routes.test.ts`), sauf celles de `isPublicApi`. Les écritures
  d'une autre origine sont refusées (`server/middleware/origin.ts`).
- Pages du site : le layout fournit le lien « Aller au contenu » et
  `<main id="contenu">` ; une page n'a pas de `<main>`, mais un seul `h1`. Chaque
  page appelle `usePageSeo(pageSeo(content, …))` (titre, description, Open Graph,
  canonique ; domaine dans `NUXT_PUBLIC_SITE_URL`). Erreurs : `apps/site/app/error.vue`.
- Couverture (DEP-08) : 80 % minimum sur `packages/shared` et `apps/admin/server`.
  Un fichier de route, de middleware ou de plugin (`server/api`, `server/routes`,
  `server/middleware`, `server/plugins`) reste mince : il valide l'entrée, appelle une fonction de
  `server/utils` (testée unitairement) et rend le résultat. Il n'est pas compté
  dans la couverture, mais il a ses tests d'intégration.
- CI (`.github/workflows/ci.yml`) : jobs `lint` (avec commitlint), `typecheck`, `test`, `build`,
  `e2e`, `lighthouse` (rapports joints au run), plus `provenance` (`provenance.yml`, DEP-19). Ces noms sont les checks
  exigés sur `preprod` et `main` : ne pas les renommer sans mettre à jour
  `.github/rulesets/preprod-main.json` et réappliquer la règle (README). Actions
  tierces épinglées par SHA de commit (version en commentaire). La CI tourne
  aussi sur les PR vers `dev` (celles de Dependabot).
- Rulesets (`.github/rulesets/`) : versionnés et testés, appliqués avec `gh api`
  (action GitHub : accord explicite de l'utilisateur). Aucune exception, pas de
  push direct sur `preprod` ni `main`, même pour un correctif urgent.
- Sécurité GitHub : Dependabot (`.github/dependabot.yml`, chaque lundi, PR vers
  `dev`, majeures de Node, `@types/node`, PostgreSQL, TypeScript, semantic-release et du preset
  `conventionalcommits` ignorées : chaque exclusion est justifiée en commentaire
  dans le fichier). CodeQL, secret
  scanning et push protection sont activés dans les réglages du dépôt, sans
  fichier. Images de base du Dockerfile écrites en clair (pas d'`ARG`) pour
  Dependabot.

- Images Docker : un seul `docker/app.Dockerfile` paramétré par `APP`, construit
  depuis la racine. L'image finale ne contient que `.output`, tourne avec
  l'utilisateur `node` et a un healthcheck `wget` sur `/api/health`.

- Compose de développement (`compose.yaml`) : image `node:24-slim` qui utilise
  les `node_modules` de la machine (Linux x64 uniquement), dépôt monté sous
  `/repo`, utilisateur `node` (uid 1000). Volumes `data` et `uploads` : écriture
  pour l'admin, lecture seule pour le site. Les tests utilisent le projet
  `bessege-test` et les ports 13000 à 13002.
- Le rechargement à chaud consomme des surveillances de fichiers (inotify),
  partagées avec VS Code et les autres projets : en cas d'erreur `ENOSPC`, relever
  `fs.inotify.max_user_watches` et `max_user_instances` (voir le README).

- Base SQLite (Drizzle, pilote `better-sqlite3`), chemin `NUXT_DATABASE_PATH`
  (`/data/bessege.sqlite` en Docker, `.data/` sans Docker). L'admin la crée et
  applique les migrations au démarrage (`server/plugins/database.ts`, migrations
  intégrées au build par le module virtuel `#bessege/migrations`) ; le site
  l'ouvre avec `openReadOnlyDatabase`, jamais `openWritableDatabase`. Il charge
  ensuite le contenu de démo des blocs absents (`loadDemoContent`, jamais
  d'écrasement) : `packages/shared/shared/content/demo/` (importé par
  `#bessege/content/demo`), fichiers dans `packages/shared/public/demo/` (servis
  sous `/demo/…`). Un bloc ajouté au schéma doit avoir sa démo (vérifié par le
  typage et `test/demo-content.test.ts`). Fichiers envoyés : `NUXT_UPLOADS_DIR`
  (`/uploads` en Docker, `.data/uploads` sans Docker), écrits par l'admin
  (`server/utils/images.ts`, sharp), servis en lecture seule par le site et l'admin
  sous `/uploads/…` (route du layer). **Jamais de
  mode WAL** : le site lit depuis un volume en lecture seule. Les tests
  d'intégration passent une base temporaire (`setup({ env: { NUXT_DATABASE_PATH } })`).

Scripts du serveur (déploiement, sauvegardes, restauration, copie vers la
préprod, retour arrière) : `docker/scripts/`, décrits dans `docs/exploitation.md`
et testés par `pnpm test:docker`. Le contenu ne remonte jamais vers la prod
(DEP-35, vérifié par `test/content-flow.test.ts`).

## TDD (obligatoire)

1. Écrire le test qui décrit le comportement attendu, le lancer, **le voir échouer**.
2. Écrire le code minimal pour le faire passer.
3. Refactoriser avec les tests au vert.

- Pas de code de production sans test rouge au préalable, y compris pour un
  correctif (test de non-régression d'abord).
- Le nom du test cite le critère : `it('ACC-15 : la carte entière mène à la page de l’épreuve', …)`.
- Unitaire et API : Vitest. Parcours et rendu : Playwright, avec un contrôle
  axe-core sur chaque page (aucune violation sérieuse ou critique).
- Pour une tâche d'infra non testable unitairement, la vérification est un check
  de CI ou une commande documentée dans l'issue.

## Conventions de code

- TypeScript strict. Composants Vue en `<script setup lang="ts">`.
- **Couleurs :** uniquement via les 5 jetons du thème (spec 04,
  `packages/shared/app/assets/css/tokens.css`), plus 4 couleurs d'état réservées
  au back-office (`--color-danger`, `-ok`, `-warn`, `-info` et leur `-bg`). Aucune couleur en dur (hexadécimal,
  `rgb()`, `hsl()`, vérifié par `test/theme.test.ts`) : transparences avec
  `color-mix()`. Jamais de texte blanc sur l'orange.
- **Styles :** CSS simple, `<style scoped>` dans les composants. Base commune
  (polices, titres, focus, `prefers-reduced-motion`) dans le layer. Boutons :
  `AppButton` (`primary`, `secondary`, `outline`), jamais un bouton stylé à la main.
- **Images du contenu :** composant `ResponsiveImage` (`srcset` WebP, dimensions,
  chargement différé), avec `v-bind` du champ image : `alt=""` pour une image
  décorative, `priority` pour la bannière seulement (SOC-12, SOC-18).
- **Accessibilité :** HTML sémantique, un seul `h1` par page, focus visible, cibles
  de 44 px minimum, `prefers-reduced-motion` respecté, texte alternatif obligatoire
  pour toute image porteuse d'information.
- **Sécurité :** un texte mis en forme s'affiche uniquement avec le composant
  `RichText`, qui l'assainit au rendu ; aucun autre `v-html` (vérifié par
  `test/rich-text.test.ts`). Le champ `richText()` l'assainit aussi à la
  validation (`shared/content/rich-text.ts`, bibliothèque `xss`, CNT-06).
  Valider toute entrée côté serveur avec le schéma Zod. Aucun secret dans le code :
  variables d'environnement en local (liste dans `.env.example`), GitHub
  Environments en CI. En-têtes de sécurité (HSTS, CSP sans `unsafe-eval`…) :
  `securityHeaders` du layer, en production ; le site refuse tout sauf GET et HEAD
  (`apps/site/server/middleware/read-only.ts`).
- Un lien externe s'ouvre dans un nouvel onglet avec `rel="noopener"` et le
  signale aux lecteurs d'écran.

## Contenu et code

- Le code monte par Git (`dev → preprod → main`). Le contenu (base SQLite et
  uploads) reste sur le serveur et ne descend que `prod → préprod → local`.
- Ajouter un champ : prévoir une valeur par défaut dans le schéma. Renommer,
  déplacer ou supprimer : écrire une migration de contenu testée (CNT-30 à CNT-33),
  ajoutée à la fin de `contentMigrations` (`apps/admin/server/utils/content-migrations.ts`),
  avec son test `apps/admin/test/content-migrations/<id>.test.ts` (modèle dans le
  README du dossier). L'admin l'applique au démarrage (publié, brouillons,
  historique) puis valide tout le contenu : invalide, il ne démarre pas.
- Ne jamais versionner de contenu réel ni de base de données.

## Branches, commits et versions

```
push ──▶ dev ──PR──▶ preprod ──PR──▶ main
```

- On travaille et on pousse directement sur `dev` : pas de branche par issue.

- Conventional Commits, description en français : `feat(site): galerie avec visionneuse`.
  Portées : `site`, `admin`, `shared`, `contenu`, `auth`, `infra`, `ci`, `docs`,
  `deps` et `deps-dev` (Dependabot), `claude`. Vérifié par commitlint (`commitlint.config.mjs`) :
  hook `commit-msg` en local, étape du job `lint` en CI.
- Merges `dev → preprod` et `preprod → main` en *merge commit*, jamais en squash
  (semantic-release a besoin des messages).
- Versions (`release.config.mjs`, workflow `release`) : à chaque push, `dev` donne
  `X.Y.Z-dev.N`, `preprod` `X.Y.Z-rc.N` et `main` `X.Y.Z`. Tag et release GitHub
  (les notes de release tiennent lieu de changelog), images
  `ghcr.io/nathanleroux29/bessege-{site,admin}:<version>`. `feat` → mineure,
  `fix`/`perf` → correctif, `docs`/`chore`/`test`… → pas de version.
- **Après chaque release sur `main`, fusionner `main` dans `dev`**
  (`git merge origin/main` puis push) : sinon `dev` et `preprod` continuent à
  numéroter l'ancienne version (testé dans `test/release.test.ts`).
- `dev` n'est pas déployé ; `preprod` et `main` le sont automatiquement après la CI.

## Issues

- Trois templates : fonctionnalité, bug, tâche technique (`.github/ISSUE_TEMPLATE/`).
- Pour transformer une spec en issues, utiliser le skill `creer-issues-depuis-spec`.
- Pour traiter une issue, utiliser le skill `traiter-issue`.
- `gh issue view N` échoue sur ce dépôt (avertissement GitHub) : toujours passer
  `--json title,body,…`.
- Labels : `type:feature`, `type:bug`, `type:tech`, `domaine:*`, `P1`, `P2`.
