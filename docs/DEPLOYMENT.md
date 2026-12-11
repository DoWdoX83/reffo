# Déploiement (Vercel)

Cinq projets Vercel, un par application, chacun avec `Root Directory = apps/<app>` et la commande de build
`turbo run build --filter=@reffo/<app>`.

| Projet  | Domaine suggéré         | Variables                                          |
| ------- | ----------------------- | -------------------------------------------------- |
| website | `reffo.<domaine>`       | `NEXT_PUBLIC_*`                                    |
| company | `app.<domaine>`         | `NEXT_PUBLIC_*`, `REFFO_API_URL`                   |
| partner | `partenaires.<domaine>` | `NEXT_PUBLIC_*`, `REFFO_API_URL`                   |
| admin   | `admin.<domaine>`       | `NEXT_PUBLIC_*`, `REFFO_API_URL`                   |
| api     | `api.<domaine>`         | toutes les variables serveur (voir ENVIRONMENT.md) |

Les noms de domaine définitifs restent à choisir : aucun n'est supposé dans le code.

## Règles

- Les déploiements preview n'appliquent **aucune** migration. Les migrations se lancent manuellement
  (`pnpm db:migrate:dry-run` puis `pnpm db:migrate`) après revue.
- `REFFO_ENV` : `preview`, `staging` ou `production`. Hors `local`, toutes les URL publiques doivent être définies.
- Après mise en ligne : ajouter les URL de callback dans Supabase Auth, déclarer le webhook Stripe et le cron outbox.
