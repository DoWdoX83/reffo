# reffo.

SaaS B2B de gestion des apporteurs d'affaires : partenaires, affaires, commissions et paiements.

Monorepo Turborepo + pnpm, Next.js 16 (App Router), Supabase (instance distante existante), Tailwind CSS 4.

## Applications

| App            | Port | Rôle                                            |
| -------------- | ---- | ----------------------------------------------- |
| `apps/website` | 3000 | Site vitrine (à venir)                          |
| `apps/company` | 3001 | Espace entreprise                               |
| `apps/partner` | 3002 | Espace apporteur, mobile-first (à venir)        |
| `apps/admin`   | 3003 | Administration reffo, MFA obligatoire (à venir) |
| `apps/api`     | 3004 | API REST `/v1`, seul backend métier             |

## Packages

`@reffo/ui` · `design-tokens` · `api-client` · `auth` · `database` (serveur uniquement) · `types` · `validation` · `utils` · `i18n` · `eslint-config` · `typescript-config`

## Démarrage

Prérequis : Node **22.12+** (`nvm use` lit `.nvmrc`), pnpm 10 (`corepack enable`). Aucun Docker, aucune base locale.

```bash
pnpm install
pnpm db:status        # état des migrations sur le Supabase distant (lecture seule)
pnpm dev              # lance toutes les apps
pnpm --filter @reffo/api dev       # API seule (3004)
pnpm --filter @reffo/company dev   # espace entreprise (3001)
```

Le fichier `.env` à la racine est la seule source de configuration (voir [docs/ENVIRONMENT.md](docs/ENVIRONMENT.md)). Il n'est jamais commité ni modifié par les outils.

## Commandes

| Commande                                     | Effet                                                                        |
| -------------------------------------------- | ---------------------------------------------------------------------------- |
| `pnpm typecheck` / `pnpm lint` / `pnpm test` | Vérifications de tout le monorepo                                            |
| `pnpm db:migrate:dry-run`                    | Exécute les migrations en attente dans une transaction annulée               |
| `pnpm db:migrate`                            | Applique les migrations en attente (une transaction par fichier)             |
| `pnpm db:test`                               | Tests SQL (RLS, isolation, quotas) dans une transaction toujours annulée     |
| `pnpm db:types`                              | Régénère `packages/database/src/generated/database.types.ts` (lecture seule) |

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [Base de données](docs/DATABASE.md) · [API](docs/API.md) · [Authentification](docs/AUTHENTICATION.md) · [Sécurité](docs/SECURITY.md) · [Permissions](docs/PERMISSIONS.md) · [Facturation](docs/BILLING.md) · [Design system](docs/DESIGN_SYSTEM.md) · [Environnement](docs/ENVIRONMENT.md) · [Tests](docs/TESTING.md) · [Déploiement](docs/DEPLOYMENT.md) · [Feuille de route](docs/ROADMAP.md) · [Avancement](PROGRESS.md)
