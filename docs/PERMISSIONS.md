# Permissions

La matrice rôle → permissions est stockée en base (`public.role_permissions`) et appliquée par la RLS et les RPC.
L'API renvoie les permissions effectives (`GET /v1/organizations/:orgId` → `permissions`), les interfaces
n'en codent aucune.

## Rôles internes

| Rôle      | Périmètre                                                                                                                  |
| --------- | -------------------------------------------------------------------------------------------------------------------------- |
| `owner`   | Tout, y compris l'abonnement. Une organisation garde toujours au moins un propriétaire.                                    |
| `admin`   | Tout sauf `billing.manage`.                                                                                                |
| `manager` | Opérations : partenaires, invitations, affaires, documents, lecture des commissions. Aucune marge interne, aucun paiement. |
| `finance` | Commissions (validation, annulation, ajustement, recalcul), paiements, exports, marges en lecture.                         |

Les apporteurs (`partner_members`) n'ont aucun accès direct aux tables d'affaires ou de commissions : ils passent par
des projections `SECURITY DEFINER` qui ne renvoient que leurs propres données, sans marge ni note interne.

## Liste des permissions

`organization.read`, `organization.update`, `members.read`, `members.manage`, `billing.read`, `billing.manage`,
`settings.manage`, `partners.read`, `partners.create`, `partners.update`, `partners.archive`, `partner_notes.read`,
`partner_notes.write`, `invitations.manage`, `deals.read`, `deals.create`, `deals.update`, `deals.archive`,
`deal_financials.read`, `deal_financials.write`, `deal_comments.internal`, `deal_comments.shared`,
`deal_documents.read`, `deal_documents.write`, `pipelines.manage`, `commission_rules.read`,
`commission_rules.manage`, `commissions.read`, `commissions.approve`, `commissions.cancel`, `commissions.adjust`,
`commissions.recalculate`, `payments.read`, `payments.create`, `payments.reverse`, `analytics.read`,
`exports.read`, `audit.read`.

## Règles d'API

- Un non-membre reçoit **404** (l'existence d'une organisation n'est pas révélée), un membre sans permission **403**.
- Toute écriture exige en plus `entitlements.access = full` : sinon `SUBSCRIPTION_READ_ONLY` ou `ORGANIZATION_SUSPENDED`.
- Un `organization_id` fourni par le client n'est jamais une preuve d'autorisation : l'appartenance est relue en base.
