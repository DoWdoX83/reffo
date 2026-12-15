# Environnement

Un seul fichier `.env` à la racine du monorepo. Chaque application charge **uniquement** les variables de sa liste
blanche (`loadRootEnv` dans `next.config.ts`). Les frontends ne reçoivent jamais de secret ; `SUPABASE_SECRET_KEY`
n'est chargée que par `apps/api`. Modèle documenté : [`.env.example`](../.env.example).

| Variable                                                             | Utilisée par              | Obligatoire                                                                           |
| -------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`   | toutes                    | oui                                                                                   |
| `SUPABASE_SECRET_KEY`                                                | api                       | oui                                                                                   |
| `SUPABASE_DB_PASSWORD` ou `SUPABASE_DB_URL`                          | scripts `db:*` uniquement | pour les migrations                                                                   |
| `REFFO_ENV`                                                          | toutes                    | `local` par défaut                                                                    |
| `NEXT_PUBLIC_*_URL`, `REFFO_API_URL`                                 | toutes                    | en développement, `http://localhost:3000` à `3004` par défaut ; obligatoires ailleurs |
| `API_CORS_ORIGINS`                                                   | api                       | par défaut, les origines des 4 applications                                           |
| `CRON_SECRET`                                                        | api                       | pour le worker outbox et le prélèvement mensuel des commissions                       |
| `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`                         | api                       | pour la facturation et les commissions via Reffo                                      |
| `STRIPE_CONNECT_WEBHOOK_SECRET`                                      | api                       | endpoint Connect (`account.updated` des comptes apporteurs)                           |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `EMAIL_FROM` | api                       | pour les e-mails (boîte OVH `contact@reffo.fr`, `ssl0.ovh.net:465`)                   |
| `INTEGRATIONS_ENCRYPTION_KEY`                                        | api                       | pour les jetons des intégrations CRM (`openssl rand -base64 32`, ne pas changer)      |
| `RATE_LIMIT_DISABLED`                                                | api                       | `false` ; ne jamais activer en production                                             |

Sur Vercel, les variables sont définies par projet ; aucun fichier `.env` n'est lu.
