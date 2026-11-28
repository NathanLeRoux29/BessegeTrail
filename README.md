# Trail de Bessèges

Site internet du **Trail de Bessèges** (Gard), 1re édition le samedi 17 avril 2027,
organisé par l'association Horizon Cévennes.

Le projet comprend :

- un **site public** : accueil, page Infos pratiques, une page par épreuve, pages
  légales ;
- un **back-office** pour modifier le contenu des sections prédéfinies (textes,
  images, liens, visibilité), avec un aperçu en direct avant publication.

Les inscriptions et les résultats ne sont pas gérés par le site : ce sont des liens
vers des plateformes externes.

## État du projet

La préparation est terminée (cadrage, specs, maquettes, outillage, backlog). Le
développement suit les [issues GitHub](https://github.com/NathanLeRoux29/BessegeTrail/issues),
regroupées en 4 milestones : M1 Socle, M2 Site public, M3 Back-office, M4 Mise en
ligne.

## Démarrer

Prérequis : Node 24 (`nvm use`) et pnpm 12 (`corepack enable`).

```bash
pnpm install
pnpm dev          # Docker : site sur http://localhost:3000, admin sur http://localhost:3001
```

- Statistiques en local : `docker compose --profile stats up` (Umami sur
  <http://localhost:3002>, identifiants par défaut d'Umami).
- Sans Docker : `pnpm dev:site` et `pnpm dev:admin`.
- Erreur `ENOSPC: System limit for number of file watchers reached` : la machine
  surveille trop de fichiers (VS Code, autres projets). À faire une fois :

  ```bash
  printf 'fs.inotify.max_user_watches=524288\nfs.inotify.max_user_instances=1024\n' \
    | sudo tee /etc/sysctl.d/60-inotify.conf
  sudo sysctl --system
  ```

### Comptes éditeurs

Pas de page d'inscription : les comptes se gèrent en ligne de commande (AUT-01,
AUT-02). La commande affiche un mot de passe temporaire, à transmettre à
l'éditeur, qui le changera à sa première connexion.

```bash
# En local (base .data/bessege.sqlite, créée au premier démarrage de l'admin)
pnpm admin:user create --email marie@exemple.fr --name Marie
pnpm admin:user reset-password --email marie@exemple.fr
pnpm admin:user disable --email marie@exemple.fr
# Sur le serveur, dans le conteneur admin
docker compose exec admin node .output/server/cli/admin-user.mjs create --email marie@exemple.fr --name Marie
```

### Variables d'environnement

`.env.example` liste les variables des apps, sans valeur. Copier en `.env` pour un
essai local sans Docker ; `.env` n'est jamais versionné (vérifié par un test).

### Secret de l'admin

`NUXT_APP_SECRET` (32 caractères au moins, par exemple `openssl rand -base64 32`)
scelle le cookie de session des éditeurs (AUT-07). Obligatoire en production et
en préproduction, propre à chaque serveur, jamais versionné (AUT-18) : le changer
déconnecte tous les éditeurs. Le Compose de développement et celui des tests de
bout en bout fournissent une valeur de test.

### Domaine public

`NUXT_PUBLIC_SITE_URL` (ex. `https://trail-besseges.fr`) donne le domaine du site
public : URL canoniques et balises Open Graph (SOC-22). À renseigner en
production et en préproduction ; sans elle, le site prend l'adresse de la requête.

### Base de données

Le contenu est dans une base SQLite (`NUXT_DATABASE_PATH`) : `/data/bessege.sqlite`
dans Docker (volume `data`), `.data/bessege.sqlite` à la racine du dépôt sans
Docker. L'admin la crée et applique les migrations à son démarrage ; le site
l'ouvre en lecture seule.

Au premier démarrage, l'admin remplit la base avec le contenu de démonstration
(`packages/shared/shared/content/demo/`). Il n'écrase jamais un bloc existant :
pour revenir à la démo en local, supprimer la base (`docker compose down -v`, ou
`.data/` sans Docker) et relancer l'admin. Les fichiers de la démo
(`packages/shared/public/demo/`) se régénèrent avec
`node packages/shared/scripts/demo-files.ts <dossier des photos>` (voir le script).

Après une modification de `packages/shared/server/database/schema.ts` :
`pnpm db:generate`, puis versionner la migration créée dans
`packages/shared/server/database/migrations/` (un test échoue sinon).

### Vérifications

Vérifications : `pnpm lint`, `pnpm typecheck`, `pnpm test` (couverture minimale
80 %), `pnpm test:e2e` (Playwright et axe-core sur les images Docker) et
`pnpm test:docker` pour les images et l'environnement Docker. La CI GitHub
Actions lance les mêmes vérifications à chaque push sur `dev` et sur chaque PR
vers `dev`, `preprod` ou `main`.

Avant le premier `pnpm test:e2e` : `pnpm exec playwright install chromium`.

### Performances

`pnpm test:lighthouse` construit les images, les démarre et lance Lighthouse CI
(`lighthouserc.cjs`) sur l'accueil et une page d'épreuve : profil mobile (écran,
processeur et réseau 4G ralentis), 3 passages par page. Il échoue sous 90 en
performance, accessibilité, bonnes pratiques ou SEO (SOC-14). Les rapports HTML
détaillés (métriques, ressources, pistes d'amélioration) sont écrits dans
`.lighthouseci/` ; à ouvrir dans un navigateur. Google Chrome doit être installé.

En CI, le job `lighthouse` fait la même mesure et joint les rapports au run
(artefact `rapport-lighthouse`, 14 jours) : *Actions → run → Artifacts*.

Image Docker d'une app (`APP=site` ou `admin`), depuis la racine :

```bash
docker build --file docker/app.Dockerfile --build-arg APP=site --tag bessege/site .
docker run --rm -p 3000:3000 bessege/site
```

## Documentation

- [Cadrage](docs/cadrage.md) : décisions techniques, architecture, coûts.
- [Spécifications](docs/specs/README.md) : user stories et critères d'acceptation.
- [Maquettes](docs/maquettes/index.html) : site public et back-office.

### Voir les maquettes

```bash
python3 -m http.server -d docs/maquettes 8000
```

Puis ouvrir <http://localhost:8000>. Les modifications faites dans le back-office
de la maquette sont conservées dans le navigateur.

## Stack

- **Nuxt 4** (Vue) en monorepo pnpm : `apps/site` (public, lecture seule),
  `apps/admin` (back-office), `packages/shared` (composants, thème, schémas Zod).
- **SQLite** (Drizzle) pour le contenu, images converties en WebP.
- **Tests** : Vitest, Playwright, axe-core. Développement en TDD.
- **Docker** en dev comme en prod, derrière **Caddy** (HTTPS automatique).
- **Umami** auto-hébergé pour les statistiques de visite, sans cookie.
- Hébergement sur un VPS OVH.

## Branches et versions

```
push ──▶ dev ──PR──▶ preprod ──PR──▶ main
          CI          CI obligatoire   CI obligatoire
          X.Y.Z-dev.N X.Y.Z-rc.N       X.Y.Z
          (local)     préproduction    production
```

Les messages de commit suivent les
[Conventional Commits](https://www.conventionalcommits.org/fr/) (vérifiés par
commitlint, en local et en CI) : les versions sont calculées automatiquement par
semantic-release, et les images Docker sont publiées sur GHCR avec ce numéro.
Après chaque mise en production, fusionner `main` dans `dev`
(`git merge origin/main`).

### Protection des branches

Les règles sont versionnées dans [.github/rulesets/](.github/rulesets/) (format
de l'API GitHub, vérifié par `test/rulesets.test.ts`) :

- `preprod` et `main` : PR obligatoire, fusionnée en *merge commit*, checks
  `lint`, `typecheck`, `test`, `build`, `e2e` et `provenance` au vert ; ni push
  direct, ni force-push, ni suppression. Aucune exception, même pour l'admin.
- `provenance` : `preprod` n'accepte que les PR venant de `dev`, `main` que celles
  venant de `preprod` (`.github/workflows/provenance.yml`).
- `dev` : push direct autorisé, force-push et suppression interdits.

Appliquer les règles (une fois), puis après chaque modification d'un fichier :

```bash
repo=NathanLeRoux29/BessegeTrail
# Création
gh api --method POST "repos/$repo/rulesets" --input .github/rulesets/preprod-main.json
gh api --method POST "repos/$repo/rulesets" --input .github/rulesets/dev.json
# Mise à jour : identifiants donnés par la liste
gh api "repos/$repo/rulesets" --jq '.[] | "\(.id) \(.name)"'
gh api --method PUT "repos/$repo/rulesets/<id>" --input .github/rulesets/dev.json
```

Renommer un job de `ci.yml` ou de `provenance.yml` impose de mettre à jour
`preprod-main.json` (le test échoue sinon) et de réappliquer la règle. En cas de
blocage, une règle se désactive dans *Settings → Rules → Rulesets*.

Le code monte vers la production par Git. Le contenu saisi dans le back-office
reste sur le serveur et ne circule que dans l'autre sens (production → préprod →
poste local). Voir la [spec 05](docs/specs/05-contenu-publication.md).
