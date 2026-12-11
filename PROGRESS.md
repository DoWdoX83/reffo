# Avancement

Dernière mise à jour : 11/12/2026.

## Terminé et vérifié

- **Monorepo** : Turborepo, pnpm, TypeScript 6 strict, ESLint 10, Prettier. `pnpm typecheck lint test` passe sur tous les packages.
- **Modèle commercial** : offre unique à 49 € HT par mois et par organisation, sans essai gratuit, partenaires et
  membres internes illimités (prix en base). Avant Stripe, chaque organisation est considérée comme payée
  (interrupteur `billing_enforced` désactivé, à activer avant la production).
- **Base de données** (11 migrations appliquées sur le Supabase distant, 55 assertions SQL qui passent) :
  identité et multi-tenant, rôles et permissions en base, partenaires, invitations (jetons hachés), affaires, pipelines,
  règles et versions de commission, commissions, paiements et allocations, plans, abonnements, droits (lecture seule
  après expiration, appliquée par la RLS), quotas protégés contre la concurrence, audit immuable, outbox, idempotence,
  limitation de débit, feature flags, Storage privé.
- **API** (`apps/api`) : socle HTTP (enveloppe `{data, meta}`, erreurs normalisées, `X-Request-Id`, CORS par liste
  blanche, rate limiting PostgreSQL, idempotence, limite de taille), vérification JWT, OpenAPI 3.1.
  Endpoints : `GET /v1/health`, `GET|PATCH /v1/me`, `GET|POST /v1/organizations`, `GET|PATCH /v1/organizations/:orgId`,
  `GET|POST /v1/organizations/:orgId/partners`, `GET /v1/organizations/:orgId/partners/:partnerId`,
  `GET /v1/openapi.json`.
- **Packages** : `api-client`, `auth` (sessions HttpOnly par application, proxy, BFF anti-CSRF, parcours
  d'authentification et MFA TOTP), `design-tokens` (palette AA), `ui` (socle de composants), `i18n` (FR).
- **Espace entreprise** (`apps/company`) : inscription, confirmation d'e-mail, connexion, mot de passe oublié et
  réinitialisation, onboarding (création d'organisation), shell (sidebar, sélecteur d'organisation,
  mobile), accueil (partenaires actifs, membres internes, état de l'abonnement), partenaires (liste paginée avec
  recherche, ajout d'une personne ou d'une société, fiche), paramètres de l'organisation (selon permissions et lecture seule).
  Vérifié sur le Supabase réel avec des comptes de test autorisés (le script de test de bout en bout a depuis été
  retiré à la demande du propriétaire, qui teste manuellement) : connexion, création d'organisation (abonnement actif), ajout de partenaires, droits du propriétaire,
  modification des paramètres, erreurs de validation, isolation entre comptes (404), rejet des anonymes (401).
  Non vérifié : l'inscription par e-mail (dépend des URL de redirection et du SMTP Supabase Auth).

## En cours / prochaines étapes

1. Partenaires : modification, archivage, invitation vers l'espace apporteur. Membres internes et invitations.
   Affaires et pipelines.
2. Moteur de commissions (RPC SQL : résolution de règle, gel de version, machine à états).
3. Paiements (RPC avec allocations et annulation).
4. Espace apporteur (`apps/partner`), administration (`apps/admin`), site vitrine (`apps/website`).
5. Outbox → Resend, Stripe Billing et webhooks, exports CSV, statistiques.
6. Playwright, CI GitHub Actions, déploiement Vercel.

## Bloqué par une configuration externe

| Sujet           | Action attendue                                                                                                                                                                                                                                        |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Stripe          | Clés `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` et création des produits/prix. Les tarifs sont en base (`plans`), rien n'est codé en dur.                                                                                                            |
| Resend          | `RESEND_API_KEY`, `EMAIL_FROM` et domaine vérifié. Les e-mails métier sont mis en file (outbox) en attendant.                                                                                                                                          |
| Supabase Auth   | Dans le tableau de bord : ajouter les URL de redirection `http://localhost:3001/auth/callback`, `:3002`, `:3003` (puis les domaines de production), configurer un SMTP (le SMTP intégré est limité à quelques e-mails par heure), activer le MFA TOTP. |
| Cron            | `CRON_SECRET` (24 caractères minimum) pour le worker outbox.                                                                                                                                                                                           |
| Contenus légaux | CGU, politique de confidentialité et mentions légales : contenu à fournir, rien n'est inventé.                                                                                                                                                         |
| Logo            | Le logo est une reconstitution SVG de l'image fournie ; remplacer par le fichier vectoriel officiel.                                                                                                                                                   |

## Points de vigilance

- Un préfixe du mot de passe `SUPABASE_DB_PASSWORD` a été affiché dans une sortie d'outil pendant le développement :
  **changer ce mot de passe** dans Supabase (Settings → Database) puis mettre à jour `.env`.
- « Confirm email » est désactivé dans Supabase Auth pour le développement (pas encore de SMTP). **À réactiver
  avant toute mise en production**, après configuration du SMTP Resend : sans confirmation, n'importe qui peut
  s'inscrire avec l'adresse d'un tiers et le formulaire révèle si une adresse a déjà un compte. L'app gère les
  deux modes.
- La clé Resend a figuré dans `.env.example` puis dans une sortie d'outil : la régénérer par prudence.
- Le projet est sur le Bureau, synchronisé par iCloud avec « Optimiser le stockage » : macOS a évincé des fichiers
  (migrations, tests, `node_modules`), ce qui bloque ESLint, TypeScript et les migrations sans message d'erreur.
  Déplacer le projet hors d'iCloud (par exemple `~/dev/reffo`). En attendant : `brctl download .` et réinstaller
  les dépendances.
- Node 22.12 minimum : avec 22.0, pnpm ignore les binaires natifs de rolldown et Vitest ne démarre pas.
