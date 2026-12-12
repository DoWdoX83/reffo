# API

Base : `REFFO_API_URL` (local `http://localhost:3004`). Versionnée sous `/v1`. Spécification OpenAPI 3.1 :
`GET /v1/openapi.json` (publique hors production, réservée aux administrateurs reffo en production).

## Conventions

- Authentification : `Authorization: Bearer <access token Supabase>`. Aucun cookie lu.
- Succès : `{ "data": …, "meta": {} }` ; listes : `meta = { page, pageSize, total, pageCount }`.
- Erreur : `{ "error": { "code", "message", "details": [{ path, message }], "requestId" } }`.
- `X-Request-Id` en entrée (si valide) et toujours en sortie.
- `Idempotency-Key` sur les créations sensibles ; `Idempotent-Replayed: true` lors d'un rejeu.
- En-têtes `RateLimit-*` et `Retry-After` ; corps JSON limité à 1 Mo.
- Dépréciation : en-têtes `Deprecation`, `Sunset`, `Link`.

| Code                                                                              | HTTP |
| --------------------------------------------------------------------------------- | ---- |
| `VALIDATION_ERROR`                                                                | 422  |
| `UNAUTHENTICATED` / `MFA_REQUIRED`                                                | 401  |
| `FORBIDDEN`, `QUOTA_EXCEEDED`, `SUBSCRIPTION_READ_ONLY`, `ORGANIZATION_SUSPENDED` | 403  |
| `NOT_FOUND`                                                                       | 404  |
| `CONFLICT`, `INVALID_STATE`, `IDEMPOTENCY_CONFLICT`                               | 409  |
| `INVITATION_EXPIRED`                                                              | 410  |
| `RATE_LIMITED`                                                                    | 429  |

## Endpoints disponibles

| Méthode    | Chemin                                                    | Permission                                                                                         |
| ---------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| GET        | `/v1/health`                                              | public                                                                                             |
| GET, PATCH | `/v1/me`                                                  | authentifié                                                                                        |
| GET        | `/v1/organizations`                                       | authentifié (organisations dont on est membre)                                                     |
| POST       | `/v1/organizations`                                       | authentifié (5 organisations détenues au maximum)                                                  |
| GET        | `/v1/organizations/:orgId`                                | membre                                                                                             |
| PATCH      | `/v1/organizations/:orgId`                                | `organization.update` + écriture autorisée                                                         |
| GET        | `/v1/organizations/:orgId/deals`                          | `deals.read`                                                                                       |
| GET        | `/v1/organizations/:orgId/deals/stages`                   | `deals.read` (étapes du pipeline par défaut)                                                       |
| PATCH      | `/v1/organizations/:orgId/deals/:dealId/stage`            | `deals.update` + écriture autorisée                                                                |
| POST       | `/v1/organizations/:orgId/partners/:partnerId/invitation` | `invitations.manage` + écriture autorisée ; renvoie un lien à partager                             |
| GET        | `/v1/invitations/:token`                                  | public (limité), aperçu de l'invitation                                                            |
| POST       | `/v1/invitations/:token/accept`                           | authentifié, e-mail vérifié identique à l'invitation                                               |
| GET        | `/v1/partner/invitations`                                 | authentifié (invitations en attente pour son e-mail vérifié)                                       |
| POST       | `/v1/partner/invitations/:invitationId/accept`            | authentifié, destinataire de l'invitation                                                          |
| GET, POST  | `/v1/partner/deals`                                       | apporteur rattaché ; la création exige l'accord du prospect et un abonnement actif de l'entreprise |
| GET        | `/v1/partner/deals/:dealId`                               | apporteur rattaché à l'affaire                                                                     |
| GET        | `/v1/partner/relationships/:partnerId/deal-types`         | apporteur rattaché                                                                                 |

Les autres endpoints du cahier des charges sont implémentés progressivement (voir [ROADMAP.md](ROADMAP.md)).
