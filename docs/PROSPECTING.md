# Agent de prospection IA

Agent autonome qui découvre des cabinets de courtage (assurance et crédit, 1 à 49 personnes), les qualifie,
rédige un premier e-mail et l'envoie depuis `contact@reffo.fr`, dans des limites strictes. Interface :
**admin.reffo.fr → Prospection IA**. Coût : 0 € (API publiques, offres gratuites Groq et Brave, boîte OVH existante).

## Fonctionnement

`pg_cron` appelle `GET /v1/cron/prospecting` toutes les 10 minutes (uniquement si l'agent est activé). Chaque
exécution prend un verrou (`prospecting_job_runs`), dispose de 45 secondes et enchaîne :

1. **Maintenance** : envois bloqués en « en cours » depuis plus de 15 min marqués incertains (jamais renvoyés),
   e-mails vers des destinataires opposés bloqués, fin automatique de campagne (date ou plafond), abonnements
   attribués, purge RGPD quotidienne (3 h).
2. **Boîte de réception** (IMAP, lecture seule, toutes les 30 min) : réponses, « STOP », rebonds. L'agent ne répond
   jamais. Taux de rebond > 5 % (sur 20 envois minimum) : pause de la campagne et suspension de l'agent.
3. **Envoi** (campagne « En cours » uniquement, lundi–vendredi 9 h–17 h Europe/Paris) : réservation atomique sous
   les plafonds total, quotidien (montée en charge) et par secteur (`prospecting_claim_email`), puis SMTP.
   Un résultat SMTP incertain reste compté et n'est jamais renvoyé automatiquement.
4. **Rédaction** (Groq, `openai/gpt-oss-120b`) : variante la moins utilisée du secteur, validation déterministe
   (70–120 mots, un seul lien, aucun rendez-vous/appel/démo/visio, aucune urgence, prix et essai conformes à la
   variante). Brouillon en simulation, « À vérifier » ou « Approuvé » (approbation automatique optionnelle).
   L'e-mail part en deux versions : texte brut et HTML au style des e-mails Reffo (gabarit dédié `apps/api/src/emails/outreach.ts` :
   logo, lien transformé en bouton « Découvrir Reffo », signature, pied de page avec désinscription). Logo commun à
   tous les envois, aucun pixel ni lien propre au destinataire en dehors de la désinscription.
5. **Qualification** (Groq, `openai/gpt-oss-20b`) : l'IA ne fait qu'extraire des signaux en citant des extraits
   (E1, E2…) ; le score /100 et la décision sont calculés en TypeScript, un signal sans extrait correspondant ne
   compte pas. Barème : secteur confirmé 45 (NAF, plus site ou analyse IA pour le crédit), e-mail publié avec MX
   25 (10 sur messagerie gratuite), PME 10, puis bonus programme d'apporteurs 10, rémunération 5, recrutement 5.
   Un petit courtier du secteur avec une adresse vérifiée atteint donc 80. Entre seuil − 15 et seuil, ou en cas
   d'incertitude ou d'accroche invérifiable : revue manuelle.
6. **Enrichissement** : domaines déduits des données du registre (noms, enseignes, sigle, nom + métier ou ville,
   nom des dirigeants + métier ; `.fr`, `.com`, `.net`, `.eu`), filtrés par DNS, puis Brave si autorisé. Un site
   est accepté seulement s'il affiche le SIREN (accueil ou mentions légales) ou, à défaut, le code postal du siège
   sur un domaine portant le nom de l'entreprise (`signals.verifiedBy`). Un site protégé est ignoré, pas bloquant.
   E-mails : texte visible, liens `mailto:` et données structurées du site (pages contact et mentions légales
   visitées) ; `robots.txt` respecté, aucune protection anti-bot contournée, adresses publiées uniquement.
7. **Découverte** : API Recherche d'entreprises (NAF 66.22Z / 66.19B, actives, PME, diffusibles, sans opposition
   commerciale), parcours par département.

## Garde-fous d'envoi réel

Un e-mail ne part que si **toutes** ces conditions sont vraies :

| Où                 | Condition                                                            |
| ------------------ | -------------------------------------------------------------------- |
| Vercel (API)       | `AGENT_ENABLED=true` et `AGENT_DRY_RUN=false`                        |
| Configuration      | agent activé, mode simulation désactivé, conditions OVH validées     |
| Campagne           | statut « En cours » (activation explicite avec confirmation)         |
| Serveur            | SMTP configuré, `CRON_SECRET` présent, agent non suspendu            |
| Moment             | jour ouvré de la campagne, plage horaire, plafonds non atteints      |

Arrêts automatiques (jamais de redémarrage automatique) : quota Brave épuisé (402), clé Groq refusée, modèle
introuvable, authentification SMTP refusée, refus de délivrabilité, taux de rebond. La raison s'affiche dans
l'admin ; un super admin lève la suspension dans Configuration.

## Déploiement

1. Migrations : `pnpm db:migrate:dry-run` puis `pnpm db:migrate` (`20261217120000_prospecting_agent.sql`,
   `20261217130000_prospecting_draft_queue.sql`). Les secrets Vault `reffo_api_url` et `reffo_cron_secret`
   (déjà utilisés par les rappels de messages) suffisent.
2. Variables du projet Vercel **api** (voir `.env.example`, aucune en `NEXT_PUBLIC_`) :
   - `GROQ_API_KEY` (console.groq.com, offre gratuite) ;
   - `SMTP_FROM` (ex. `Dorian de Reffo <contact@reffo.fr>`), `SMTP_SECURE=true` (SMTP_HOST/PORT/USER/PASSWORD existants) ;
   - `IMAP_HOST=ssl0.ovh.net`, `IMAP_PORT=993`, `IMAP_USER=contact@reffo.fr`, `IMAP_PASSWORD` ;
   - optionnel : `POSTHOG_API_KEY`, `POSTHOG_HOST` ; `BRAVE_API_KEY` + `BRAVE_ENABLED=true` une fois l'usage confirmé ;
   - laisser `AGENT_ENABLED=false` et `AGENT_DRY_RUN=true` pour la simulation.
3. Variable du projet Vercel **website** : `REFFO_API_URL=https://api.reffo.fr` (compteur des visites issues des
   e-mails ; sans elle, rien n'est compté mais le site fonctionne).
4. Redéployer api, admin, company et website.

## Pilote : du test à l'envoi réel

1. Admin → Prospection IA → Configuration : cocher « Agent activé » (mode simulation laissé coché), enregistrer.
   Pour la simulation, mettre `AGENT_ENABLED=true` sur Vercel (garder `AGENT_DRY_RUN=true`).
2. Campagnes → Nouvelle campagne (5 jours ouvrés, 50/jour, 250 au total, 25 assurance + 25 crédit, montée en
   charge 10, 20, 35, 50, 50) → **Lancer la simulation**. « Exécuter maintenant » accélère les premiers essais.
3. Relire les prospects et les brouillons (Prospects, E-mails) ; modifier, approuver ou rejeter.
4. Valider les conditions d'utilisation de la boîte OVH pour ce type d'envoi, puis : `AGENT_DRY_RUN=false` sur
   Vercel, décocher le mode simulation et cocher « conditions validées » dans Configuration, tester le SMTP.
5. Campagne → **Activer les envois réels** (confirmation obligatoire). Pause / arrêt à tout moment.

## Mesure

UTM des liens : `utm_source=reffo_outreach`, `utm_medium=email`, `utm_campaign=<slug>`, `utm_content=<A|B|C|D|E>`,
`utm_term=<insurance|credit>`. Le site les propage jusqu'à l'inscription (sans cookie), l'inscription les garde
dans les métadonnées du compte, la création de l'organisation crée l'attribution et l'essai (variantes B, C, D et E).
Variantes : A avantages · B + essai · C + prix et essai · D = C terminé par une question directe · E = C + argument de
rentabilité (A et B retirées des nouvelles campagnes). La répartition équilibre les variantes parmi les e-mails rédigés
depuis le dernier changement de la liste (`variants_changed_at`).
Chaque lien porte aussi `rid` : jeton opaque dérivé de l'id de l'e-mail (HMAC, seule son empreinte est stockée).
Le proxy du site l'envoie avec le compteur puis redirige vers l'adresse sans `rid` ; seules les visites jugées
humaines incrémentent `visit_count`, `first_visit_at`, `last_visit_at` de l'e-mail (visibles dans l'admin).
Un antivirus de messagerie qui imite un navigateur peut toutefois compter comme une visite.
Événements PostHog côté serveur (si clé) : `prospect_discovered`, `prospect_qualified`, `prospect_rejected`,
`outreach_email_generated|sent|failed|bounced|replied|unsubscribed`, `outreach_landing_viewed`,
`outreach_signup_completed`, `outreach_trial_started`, `outreach_subscription_started` — identifiants opaques
uniquement, aucune donnée personnelle. Indicateur principal : abonnements payants et MRR par variante.

## Données et RGPD

Tables `prospecting_*` : RLS sans politique, aucun droit pour `anon`/`authenticated` (service role uniquement après
contrôle admin). Déduplication par SIREN, domaine et e-mail ; une entreprise n'est contactée qu'une fois.
Opposition : empreintes SHA-256 (e-mail, domaine, SIREN), conservées sans limite pour respecter le refus.
Rétention : 6 mois pour les entreprises non contactées, 3 ans après le dernier échange sinon. Effacement à la demande
depuis la fiche prospect. Mention dans la politique de confidentialité (« Prospection commerciale de Reffo »).
