# Sécurité

| Menace                    | Contre-mesure                                                                                                                                            |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accès inter-organisations | RLS sur toutes les tables, FK composites `(organization_id, id)`, appartenance relue en base, 404 pour les non-membres.                                  |
| Élévation de privilèges   | Permissions en base ; aucune décision fondée sur les métadonnées utilisateur ; grants par colonne ; écritures financières par RPC uniquement.            |
| CSRF                      | API sans cookie (Bearer uniquement). BFF : contrôle d'`Origin`, `Sec-Fetch-Site`, en-tête personnalisé. Server Actions : contrôle d'origine de Next.     |
| Vol de session            | Cookies HttpOnly, SameSite=Lax, Secure ; un cookie par application.                                                                                      |
| Jetons d'invitation       | Stockés hachés (SHA-256), usage unique, expiration, liés à l'adresse destinataire, régénérés à chaque envoi.                                             |
| Force brute / abus        | Rate limiting PostgreSQL partagé entre instances (pas en mémoire) : 600/min par défaut, 120 en écriture, 20 pour les opérations sensibles, 60 en public. |
| Rejeu                     | `Idempotency-Key` sur les créations sensibles (empreinte SHA-256 du corps, rejeu de la réponse, conflit si le corps diffère).                            |
| Injection CSV             | Neutralisation des cellules commençant par `= + - @ \t \r`.                                                                                              |
| Redirection ouverte       | `safeNextPath` sur tous les paramètres `next`.                                                                                                           |
| Fuite d'information       | Messages d'erreur génériques, détails PostgreSQL jamais renvoyés, logs JSON avec masquage des clés sensibles, `X-Request-Id` pour corréler.              |
| En-têtes                  | CSP, `nosniff`, `X-Frame-Options: DENY`, COOP, Referrer-Policy, Permissions-Policy, HSTS en production. L'API répond avec `default-src 'none'`.          |
| Données de production     | Migrations : dry-run transactionnel, aucune migration destructive sans validation, aucun seed ni reset automatique. Tests SQL toujours annulés.          |

## Limites connues

- CSP avec `'unsafe-inline'` pour les scripts (requis par Next sans nonce) : passage à une CSP à nonce prévu.
- Rate limiting en « fail-open » si la base est indisponible (avertissement journalisé) pour ne pas bloquer le service.
- Derrière le BFF, l'API voit l'IP du serveur Next : les limites des routes authentifiées portent sur l'utilisateur.
