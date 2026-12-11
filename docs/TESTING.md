# Tests

Aucun Docker, aucune base locale.

| Niveau                    | Commande       | Détail                                                                                                                                                                                                                                                                                                    |
| ------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unitaires                 | `pnpm test`    | Vitest : montants, CSV (injection de formules), validation, client API, redirections sûres, mapping d'erreurs, traductions.                                                                                                                                                                               |
| Base de données           | `pnpm db:test` | Fichiers `tests/db/*.sql` exécutés sur le Supabase distant **dans une transaction toujours annulée** : rien n'est persisté. Les migrations en attente sont chargées dans la même transaction. Utilisateurs fictifs en `@reffo-tests.invalid`.                                                             |
| Bout en bout (navigateur) | à venir        | Playwright sur les serveurs de dev, avec les mêmes comptes de test.                                                                                                                                                                                                                                       |

## Couverture SQL actuelle (55 assertions)

- Isolation entre organisations (lecture, écriture, FK composites inter-tenant).
- Permissions par rôle, colonnes protégées (marges, notes internes, `token_hash`).
- Invitations : expiration, usage unique, e-mail destinataire, e-mail confirmé.
- Quotas de partenaires et de membres, dernier propriétaire.
- Lecture seule après expiration de l'essai, écritures financières réservées aux RPC.
