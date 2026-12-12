# Feuille de route

| Phase | Contenu                                        | État                 |
| ----- | ---------------------------------------------- | -------------------- |
| 1     | Monorepo, outillage, environnement             | ✅                   |
| 2     | Schéma, RLS, tests SQL                         | ✅                   |
| 3     | Design system                                  | 🟡 socle livré       |
| 4     | API : socle, `me`, organisations               | ✅                   |
| 5     | Authentification, sessions, BFF, onboarding    | ✅                   |
| 6     | Membres, invitations, partenaires              | ⏳                   |
| 7     | Affaires, pipelines, documents                 | ⏳                   |
| 8     | Moteur de commissions                          | ⏳ (schéma prêt)     |
| 9     | Paiements                                      | ⏳ (schéma prêt)     |
| 10    | Espace apporteur                               | ⏳                   |
| 11    | Notifications (outbox, Resend)                 | ⏳ bloqué par Resend |
| 12    | Stripe Billing                                 | ⏳ bloqué par Stripe |
| 13    | Administration Reffo                           | ✅                   |
| 14    | Site vitrine, SEO, Playwright, CI, déploiement | 🟡 site vitrine livré |

Parcours MVP prioritaire : création de compte → organisation → règle → invitation → acceptation → affaire →
commission → validation → paiement → licence → suivi admin. Les deux premières étapes sont implémentées ; les tests
fonctionnels sont faits manuellement par le propriétaire du projet.
