# Facturation

## Offres

Une offre unique, stockée dans la table `plans` (montant en centimes), jamais dans le code :

| Offre   | Prix             | Partenaires | Membres internes |
| ------- | ---------------- | ----------- | ---------------- |
| `reffo` | 49 € HT par mois | illimités   | illimités        |

**Un abonnement par organisation** : un compte qui possède trois organisations paie trois abonnements. Pas d'essai
gratuit. Pas de facturation annuelle pour l'instant (`yearly_price_minor` nul). Les anciennes offres Starter, Business et
Enterprise sont désactivées (`is_active = false`) mais conservées, car l'historique peut les référencer. Le nombre de
membres internes et de partenaires actifs est compté et affiché (`get_organization_stats`), sans limite.

## Droits (`entitlements`)

`private.organization_entitlements(org)` calcule `access` (`full`, `read_only`, `suspended`), `reason`, l'offre,
les fonctionnalités et les limites :

- Création d'organisation : abonnement sur la première offre active et publique (aujourd'hui `reffo`), sans essai.
  - Interrupteur `billing_enforced` (table `feature_flags`) **désactivé** tant que Stripe n'est pas branché : toute
    nouvelle organisation est considérée comme payée (`active`).
  - **Activé** (à faire avant la mise en production avec Stripe) : une nouvelle organisation démarre `incomplete`, donc
    en lecture seule, jusqu'au paiement de son abonnement Stripe. Les organisations créées avant l'activation restent
    `active` sans abonnement Stripe : les régulariser ou leur accorder une licence offerte.
- Abonnement impayé, annulé ou non finalisé (`incomplete`) : **lecture seule** (appliquée par la RLS et les RPC, données consultables).
- Période de grâce, licence offerte, extension d'essai et hausse de limites : `subscription_overrides`
  (Super Admin). Une dérogation ne peut qu'augmenter une limite.

## Stripe (bloqué : clés manquantes)

À faire dès que `STRIPE_SECRET_KEY` et `STRIPE_WEBHOOK_SECRET` sont fournis : création des produits et prix à partir
de `plans`, Checkout, portail client, webhook signé et idempotent (`webhook_events`, ordre par
`stripe_event_created_at`). Aucun abonnement payant n'est souscrit automatiquement.
