# Base de données

Supabase distant existant (PostgreSQL 17). Migrations SQL dans `supabase/migrations`, appliquées par
`scripts/db/migrate.mjs` et tracées dans `supabase_migrations.schema_migrations` (compatible Supabase CLI).

## Règles

- Jamais de `supabase start`, de Docker, de reset distant ni de seed automatique.
- Toute migration passe d'abord par `pnpm db:migrate:dry-run` (transaction annulée).
- Aucune migration destructive (`drop`, suppression de colonne, réécriture de données) sans validation explicite.
- Les tables d'autres applications ne sont jamais modifiées.

## Schémas

- `public` : tables exposées par la Data API, RLS activée partout, `anon` sans aucun privilège.
- `private` : helpers `SECURITY DEFINER` (`is_org_member`, `has_permission`, `can_write`,
  `organization_entitlements`, `audit`, `enqueue_outbox`…), non exposé.

## Tables

| Domaine       | Tables                                                                                                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identité      | `profiles`, `platform_admins`, `roles`, `permissions`, `role_permissions`                                                                                       |
| Organisations | `organizations`, `organization_members`, `organization_settings`                                                                                                |
| Partenaires   | `partners`, `partner_members`, `partner_notes`, `invitations`                                                                                                   |
| Affaires      | `deal_types`, `pipelines`, `pipeline_stages`, `deals`, `deal_financials`, `deal_status_history`, `deal_comments`, `deal_documents`                              |
| Commissions   | `commission_rules`, `commission_rule_versions`, `commissions`, `commission_adjustments`, `commission_status_history`                                            |
| Paiements     | `payments`, `payment_allocations`, `payment_documents`                                                                                                          |
| Facturation   | `plans`, `subscriptions`, `subscription_overrides`                                                                                                              |
| Système       | `notifications`, `notification_preferences`, `audit_logs`, `webhook_events`, `idempotency_keys`, `outbox_events`, `feature_flags`, `private.rate_limit_buckets` |

## Conventions

- Montants en `bigint` (centimes) + `currency_code` (`EUR`, `CHF`) ; pourcentages `numeric(7,4)` ; arrondi « half away from zero ».
- FK composites `(organization_id, X_id)` : impossible de référencer une ligne d'une autre organisation.
- Tables d'historique et `audit_logs` immuables (trigger `forbid_mutation`).
- Références d'affaires `AFF-00001` attribuées sous verrou (`organization_settings`).
- Quotas (partenaires actifs, membres) vérifiés sous `pg_advisory_xact_lock`.

## Types TypeScript

`pnpm db:types` lit `pg_catalog` (lecture seule) et écrit `packages/database/src/generated/database.types.ts`.
