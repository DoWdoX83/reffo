# Authentification et sessions

## Sessions isolées par application

Chaque application a son propre cookie de session : `reffo-company-auth`, `reffo-partner-auth`, `reffo-admin-auth`.
Les navigateurs n'isolent pas les cookies par port, le nom distinct garantit donc l'isolation en local ; en
production les applications sont sur des hôtes différents et les cookies sont host-only (pas d'attribut `Domain`).

Cookies : `HttpOnly`, `SameSite=Lax`, `Secure` en production. Toute l'authentification Supabase est faite côté
serveur (Server Actions, Route Handlers), le JavaScript du navigateur n'a jamais accès aux jetons.

## Flux

| Étape                       | Mise en œuvre                                                                                         |
| --------------------------- | ----------------------------------------------------------------------------------------------------- |
| Inscription                 | `signUp` avec `emailRedirectTo = <app>/auth/callback?next=/onboarding`                                |
| Confirmation / récupération | `GET /auth/callback` : échange PKCE `code`, ou `token_hash` + `type` (modèles d'e-mail personnalisés) |
| Connexion                   | `signInWithPassword` (Server Action)                                                                  |
| Mot de passe oublié         | Réponse identique que le compte existe ou non (pas d'énumération)                                     |
| Rafraîchissement            | `proxy.ts` appelle `getClaims()` et persiste les cookies renouvelés                                   |
| Déconnexion                 | `signOut({ scope: "local" })` : seule la session de l'application courante est fermée                 |
| MFA (admin)                 | TOTP : enrôlement, challenge, niveau `aal2` exigé par l'API sur `/v1/admin/*`                         |

Les redirections `next` sont filtrées par `safeNextPath` (chemins relatifs uniquement, pas de `//`, pas de `\`).

## Du cookie au Bearer

- **Server Components / Server Actions** : `serverApi(app)` lit la session vérifiée et appelle l'API avec
  `Authorization: Bearer`.
- **Navigateur** : `createBrowserApiClient()` appelle `/bff/v1/...` sur sa propre origine. Le BFF :
  - n'accepte que les chemins de sa liste blanche (par exemple, l'espace apporteur ne peut pas joindre `/v1/admin`) ;
  - pour les méthodes non sûres, exige `Origin` identique, `Sec-Fetch-Site: same-origin` (si envoyé) et l'en-tête
    `X-Reffo-Bff: 1` (impose un preflight CORS jamais accordé) ;
  - retire `Set-Cookie` et les en-têtes CORS de la réponse amont.

## Vérification côté API

`authenticate()` n'accepte que `Authorization: Bearer`, vérifie la signature via `auth.getClaims`, puis contrôle
explicitement `iss`, `aud = authenticated`, `role`, `exp` et refuse les sessions anonymes. Aucune métadonnée
modifiable par l'utilisateur n'accorde de privilège ; l'état « e-mail vérifié » est lu sur le serveur Auth.

## Configuration manuelle requise (tableau de bord Supabase)

- Authentication → URL Configuration : `Site URL` et Redirect URLs `http://localhost:3001/auth/callback`,
  `http://localhost:3002/auth/callback`, `http://localhost:3003/auth/callback` puis les domaines de production.
- Authentication → SMTP : SMTP personnalisé (le service intégré est limité et réservé aux tests).
- Authentication → MFA : activer TOTP.
