# Déploiement (Vercel)

Cinq projets Vercel, un par application, chacun avec `Root Directory = apps/<app>` et la commande de build
`turbo run build --filter=@reffo/<app>`.

| Projet  | Domaine            | Variables                                                        |
| ------- | ------------------ | ---------------------------------------------------------------- |
| website | `reffo.fr`         | `REFFO_ENV`, `NEXT_PUBLIC_*_URL`, `REFFO_API_URL` (prospection)  |
| company | `client.reffo.fr`  | `REFFO_ENV`, `NEXT_PUBLIC_*`, `REFFO_API_URL`                    |
| partner | `partner.reffo.fr` | `REFFO_ENV`, `NEXT_PUBLIC_*`, `REFFO_API_URL`                    |
| admin   | `admin.reffo.fr`   | `REFFO_ENV`, `NEXT_PUBLIC_*`, `REFFO_API_URL`                    |
| api     | `api.reffo.fr`     | `NEXT_PUBLIC_*` et toutes les variables serveur (ENVIRONMENT.md) |

Les domaines ne sont jamais écrits dans le code : ils viennent uniquement des variables `NEXT_PUBLIC_*_URL` et
`REFFO_API_URL`. Les variables `NEXT_PUBLIC_*` sont figées au build : toute modification exige un redéploiement.

## Règles

- Les déploiements preview n'appliquent **aucune** migration. Les migrations se lancent manuellement
  (`pnpm db:migrate:dry-run` puis `pnpm db:migrate`) après revue.
- `REFFO_ENV` : `preview`, `staging` ou `production`. Hors `local`, toutes les URL publiques doivent être définies.
- Après mise en ligne : ajouter les URL de callback dans Supabase Auth, déclarer le webhook Stripe et le cron outbox.
- Rappels de messages non lus : dans l'éditeur SQL Supabase, créer les deux secrets lus par la tâche `pg_cron` `reffo-message-emails` (sans eux, elle ne fait rien) :
  `select vault.create_secret('https://<domaine de l’API>', 'reffo_api_url');`
  `select vault.create_secret('<valeur de CRON_SECRET>', 'reffo_cron_secret');`
- E-mails d'authentification Supabase (Authentication → Emails) :
  - SMTP Settings : hôte `ssl0.ovh.net`, port `465`, utilisateur `contact@reffo.fr`, mot de passe de la boîte, expéditeur `contact@reffo.fr` nommé `Reffo`.
  - Templates : coller chaque fichier de `supabase/templates` avec son objet (affiché par `node apps/api/scripts/build-auth-emails.ts`, qui régénère les fichiers après une modification de `apps/api/src/emails/layout.ts`).
