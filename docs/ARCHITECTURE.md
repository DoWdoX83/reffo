# Architecture

```
Navigateur ──cookie HttpOnly──▶ App Next.js (company / partner / admin)
                                  ├─ Server Components / Server Actions ──Bearer──┐
                                  └─ /bff/v1/* (route BFF) ───────────────Bearer──┤
                                                                                  ▼
                                                                        apps/api (/v1, REST)
                                                                                  │ JWT de l'utilisateur
                                                                                  ▼
                                                                    Supabase (PostgREST + RLS)
```

## Principes

- **Un seul backend métier** : `apps/api`. Les frontends n'importent jamais `@reffo/database` (règle ESLint) et
  n'accèdent pas directement aux tables.
- **L'API agit au nom de l'utilisateur** : elle transmet le JWT à PostgREST, la RLS s'applique donc à chaque
  requête. La clé secrète Supabase (`service_role`) n'est utilisée que pour les tâches système (rate limiting,
  aperçu d'invitation, outbox, webhooks), jamais pour contourner la RLS d'un utilisateur.
- **Écritures sensibles par RPC** : les montants, commissions et paiements ne sont modifiables que par des
  fonctions SQL `SECURITY DEFINER` qui vérifient permissions, droits d'abonnement et état.
- **L'API ne lit aucun cookie** : elle est immunisée contre le CSRF par construction. Les applications traduisent
  leur session en Bearer (voir [AUTHENTICATION.md](AUTHENTICATION.md)).

## Organisation du code de l'API

```
apps/api/src/
  app/v1/**/route.ts      Route Handlers minces (réexport des controllers)
  modules/<domaine>/
    *.controller.ts       HTTP : validation d'entrée, codes de statut
    *.service.ts          Règles métier
    *.policy.ts           Autorisations (permissions, droits d'écriture)
    *.repository.ts       Accès aux données (PostgREST / RPC)
    *.mapper.ts           Projection v1 des lignes SQL
  lib/http/               Wrappers authed/publicRoute, réponses, idempotence
  security/               JWT, CORS, rate limiting
  errors/                 AppError, mapping des erreurs PostgreSQL
```

## Décisions

| Décision                                      | Raison                                                                                                          |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| `cacheComponents` désactivé                   | Les pages authentifiées sont dynamiques par nature ; on évite toute mise en cache de données par utilisateur.   |
| Schéma `public` + schéma `private` non exposé | Le projet Supabase est dédié à reffo ; les helpers d'autorisation vivent dans `private`.                        |
| Pas d'ORM                                     | Migrations SQL versionnées, types générés depuis `pg_catalog`, aucun Docker requis.                             |
| Montants en `bigint` (unités mineures)        | Aucun flottant dans les calculs financiers.                                                                     |
| Proxy exclu de `/bff`                         | Le proxy Next met les corps de requête en mémoire et peut les tronquer ; le BFF rafraîchit lui-même la session. |
