# Déploiement (Vercel)

Cinq projets Vercel, un par application, chacun avec `Root Directory = apps/<app>` et la commande de build
`turbo run build --filter=@reffo/<app>`.

| Projet  | Domaine            | Variables                                                       |
| ------- | ------------------ | --------------------------------------------------------------- |
| website | `reffo.fr`         | `REFFO_ENV`, `NEXT_PUBLIC_*_URL`                                |
| company | `client.reffo.fr`  | `REFFO_ENV`, `NEXT_PUBLIC_*`, `REFFO_API_URL`                   |
| partner | `partner.reffo.fr` | `REFFO_ENV`, `NEXT_PUBLIC_*`, `REFFO_API_URL`                   |
| admin   | `admin.reffo.fr`   | `REFFO_ENV`, `NEXT_PUBLIC_*`, `REFFO_API_URL`                   |
| api     | `api.reffo.fr`     | `NEXT_PUBLIC_*` et toutes les variables serveur (ENVIRONMENT.md) |

Les domaines ne sont jamais écrits dans le code : ils viennent uniquement des variables `NEXT_PUBLIC_*_URL` et
`REFFO_API_URL`. Les variables `NEXT_PUBLIC_*` sont figées au build : toute modification exige un redéploiement.

## Règles

- Les déploiements preview n'appliquent **aucune** migration. Les migrations se lancent manuellement
  (`pnpm db:migrate:dry-run` puis `pnpm db:migrate`) après revue.
- `REFFO_ENV` : `preview`, `staging` ou `production`. Hors `local`, toutes les URL publiques doivent être définies.
- Après mise en ligne : ajouter les URL de callback dans Supabase Auth, déclarer le webhook Stripe et le cron outbox.
