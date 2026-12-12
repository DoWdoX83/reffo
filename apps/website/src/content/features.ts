import {
  BarChart3,
  Calculator,
  FileSignature,
  KanbanSquare,
  Smartphone,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import type { Faq } from "@/lib/seo";

export type MockupKind = "pipeline" | "tiers" | "contract" | "payments" | "partner" | "analytics";

export type Feature = {
  slug: string;
  icon: LucideIcon;
  /** Short label (navigation, cards). */
  name: string;
  /** H1. */
  title: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  summary: string;
  intro: string;
  mockup: MockupKind;
  sections: { title: string; body: string; points?: string[] }[];
  faqs: Faq[];
};

export const features: Feature[] = [
  {
    slug: "suivi-des-affaires",
    icon: KanbanSquare,
    name: "Suivi des affaires",
    title: "Suivez chaque affaire apportée, de la recommandation à l'encaissement",
    metaTitle: "Suivi des affaires apportées par vos apporteurs",
    metaDescription:
      "Centralisez les recommandations de vos apporteurs d'affaires dans un pipeline clair : étape, montant, historique, apporteur. Plus aucune affaire perdue dans un tableur.",
    keywords: [
      "suivi apporteur d'affaires",
      "suivi des recommandations",
      "pipeline apporteurs",
      "CRM apporteur d'affaires",
    ],
    summary:
      "Un pipeline unique pour toutes les recommandations : qui a apporté quoi, où en est l'affaire, combien elle rapporte.",
    intro:
      "Les apporteurs transmettent leurs prospects depuis leur espace. Vous les retrouvez dans un pipeline partagé, avec une référence unique, le montant estimé puis signé, et un historique complet. Fini les recommandations envoyées par SMS et oubliées dans un tableur.",
    mockup: "pipeline",
    sections: [
      {
        title: "Un pipeline pensé pour l'apport d'affaires",
        body: "Chaque affaire suit des étapes claires : nouvelle, en cours, signée, terminée ou perdue. Vous voyez d'un coup d'œil ce qui arrive, ce qui avance et ce qui a été gagné, apporteur par apporteur.",
        points: [
          "Référence unique par affaire (AFF-00042) pour en parler sans ambiguïté avec l'apporteur",
          "Montant estimé puis montant final signé, en euros HT",
          "Historique des changements d'étape, daté et attribué",
          "Responsable interne assigné à chaque affaire",
        ],
      },
      {
        title: "Des recommandations complètes dès le départ",
        body: "Le formulaire de l'apporteur demande ce dont vous avez besoin pour rappeler le prospect : nom, société, coordonnées, besoin. L'apporteur confirme avoir obtenu l'accord du prospect pour être recontacté : vous restez dans les clous du RGPD.",
      },
      {
        title: "L'apporteur sait toujours où en est sa recommandation",
        body: "Chaque changement d'étape est visible dans l'espace apporteur. Quand l'affaire est signée, il est prévenu instantanément par une notification. Vous n'avez plus à répondre à « alors, ça a donné quoi ? ».",
      },
      {
        title: "Toute l'équipe sur la même information",
        body: "Commerciaux, direction, comptabilité : chacun accède aux affaires selon son rôle. Les montants signés, la date d'encaissement et la commission due sont au même endroit, sans ressaisie entre le commercial et la finance.",
      },
    ],
    faqs: [
      {
        question: "Peut-on saisir soi-même une affaire apportée hors de la plateforme ?",
        answer:
          "Oui. Une affaire peut être créée par l'apporteur depuis son espace ou par votre équipe, en l'attribuant à l'apporteur concerné. La commission est calculée de la même façon.",
      },
      {
        question: "Les apporteurs voient-ils les affaires des autres apporteurs ?",
        answer:
          "Non. Chaque apporteur ne voit que les affaires qu'il a transmises. L'isolation est appliquée au niveau de la base de données, pas seulement dans l'interface.",
      },
      {
        question: "Comment l'apporteur est-il tenu au courant ?",
        answer:
          "Il suit l'étape de chacune de ses affaires depuis son espace, et reçoit une notification en temps réel quand l'affaire est signée, quand sa commission devient due et quand il est payé.",
      },
    ],
  },
  {
    slug: "commissions-apporteurs",
    icon: Calculator,
    name: "Calcul des commissions",
    title: "Le calcul des commissions de vos apporteurs, enfin automatique",
    metaTitle: "Calcul automatique des commissions d'apporteurs d'affaires",
    metaDescription:
      "Pourcentage, montant fixe ou paliers progressifs : configurez vos barèmes de commission une fois, Reffo calcule chaque commission à la signature. Minimum, plafond, versions.",
    keywords: [
      "calcul commission apporteur d'affaires",
      "barème commission apporteur",
      "commission par paliers",
      "rémunération apporteur d'affaires",
    ],
    summary:
      "Pourcentage, montant fixe ou paliers : la commission est calculée automatiquement à la signature de l'affaire.",
    intro:
      "Configurez vos barèmes en trois étapes avec une simulation en direct. À la signature d'une affaire, Reffo applique le barème du contrat de l'apporteur et calcule la commission au centime près. Plus de calcul à la main, plus de contestation.",
    mockup: "tiers",
    sections: [
      {
        title: "Trois modes de rémunération",
        body: "Choisissez le mode qui correspond à votre politique commerciale, et attribuez un barème différent à chaque apporteur si besoin.",
        points: [
          "Pourcentage du montant HT de l'affaire, avec minimum et plafond optionnels",
          "Montant fixe par affaire signée",
          "Paliers selon le nombre d'affaires signées ou le chiffre d'affaires apporté",
        ],
      },
      {
        title: "Des paliers qui motivent vraiment",
        body: "Récompensez vos meilleurs apporteurs : 10 % jusqu'à la 5e affaire, 15 % au-delà. Le compteur peut repartir à zéro chaque mois, trimestre ou année. En mode progressif, chaque affaire est payée au palier où elle se situe ; en mode rétroactif, les affaires déjà signées sont réajustées et le complément est ajouté automatiquement.",
      },
      {
        title: "Des barèmes versionnés, des contrats protégés",
        body: "Modifier un barème crée une nouvelle version. Les contrats déjà signés conservent la version en vigueur au moment de leur signature : un apporteur n'a jamais de mauvaise surprise, et vous gardez une trace exacte de ce qui a été convenu.",
      },
      {
        title: "Une commission due au bon moment",
        body: "La commission est calculée à la signature, puis devient due quand votre client a payé. Vous ne versez jamais une commission sur une affaire impayée, et l'apporteur suit chaque étape depuis son espace.",
      },
    ],
    faqs: [
      {
        question: "Quel taux de commission pour un apporteur d'affaires ?",
        answer:
          "Il n'existe pas de taux légal. En pratique, la commission se situe le plus souvent entre 5 % et 15 % du montant HT de l'affaire, davantage pour des prestations de service à forte marge. Reffo vous permet de simuler l'effet d'un barème avant de l'appliquer.",
      },
      {
        question: "Peut-on appliquer des barèmes différents selon les apporteurs ?",
        answer:
          "Oui. Vous créez autant de barèmes que nécessaire et choisissez celui qui s'applique lors de l'invitation de chaque apporteur. Le barème est repris dans son contrat.",
      },
      {
        question: "Que se passe-t-il si je modifie un barème ?",
        answer:
          "Une nouvelle version est créée pour les futurs contrats. Les apporteurs dont le contrat est déjà signé restent sur la version d'origine.",
      },
    ],
  },
  {
    slug: "contrat-apporteur-affaires",
    icon: FileSignature,
    name: "Contrat en ligne",
    title: "Un contrat d'apporteur d'affaires généré et signé en ligne",
    metaTitle: "Contrat d'apporteur d'affaires généré et signé en ligne",
    metaDescription:
      "Reffo génère le contrat d'apporteur d'affaires de chaque partenaire à partir de votre barème, et le fait signer en ligne par les deux parties. Fini les PDF perdus.",
    keywords: [
      "contrat apporteur d'affaires",
      "contrat apporteur d'affaires en ligne",
      "signature contrat apporteur",
      "modèle contrat apporteur d'affaires",
    ],
    summary:
      "Le contrat reprend automatiquement le barème convenu et se signe en ligne, par vous puis par l'apporteur.",
    intro:
      "Quand vous invitez un apporteur, Reffo prépare son contrat à partir du barème choisi : identité des parties, mode de rémunération, conditions de versement. Vous signez, l'apporteur signe depuis son espace, et le document signé reste accessible aux deux parties.",
    mockup: "contract",
    sections: [
      {
        title: "Un contrat cohérent avec ce qui sera payé",
        body: "Le contrat est généré à partir du barème qui servira au calcul des commissions. Ce qui est écrit est exactement ce qui sera calculé : aucune divergence possible entre le document et la réalité.",
      },
      {
        title: "Signature en ligne, des deux côtés",
        body: "Vous signez depuis votre espace, l'apporteur reçoit une invitation et signe à son tour, sur ordinateur ou sur mobile. Chaque signature est horodatée. Le statut du contrat (à signer, en attente de l'apporteur, signé) est visible en un coup d'œil.",
        points: [
          "Référence unique par contrat",
          "Dates de signature de chaque partie",
          "Impression ou enregistrement en PDF depuis le navigateur",
          "Contrat annulable si la relation s'arrête",
        ],
      },
      {
        title: "Une base solide en cas de désaccord",
        body: "Un apport d'affaires sans contrat écrit est la première source de litiges : qui a apporté le client, quel taux, quand payer. Avec un contrat signé et un historique d'affaires horodaté, la discussion tient en une minute.",
      },
    ],
    faqs: [
      {
        question: "Le contrat d'apporteur d'affaires est-il obligatoire ?",
        answer:
          "La loi n'impose pas d'écrit, mais il est vivement recommandé : il fixe la mission, la rémunération, la durée et l'exclusivité éventuelle. Sans écrit, prouver ce qui a été convenu devient très difficile.",
      },
      {
        question: "Quelle valeur a la signature en ligne ?",
        answer:
          "La signature électronique est reconnue en droit français (article 1367 du Code civil). Reffo utilise une signature électronique simple, horodatée et rattachée au compte authentifié du signataire, adaptée à ce type de contrat commercial.",
      },
      {
        question: "Puis-je utiliser mon propre modèle de contrat ?",
        answer:
          "Le contrat généré couvre les clauses essentielles de l'apport d'affaires. Si votre activité est réglementée (assurance, crédit, immobilier), faites-le relire par votre conseil pour l'adapter.",
      },
    ],
  },
  {
    slug: "paiement-commissions",
    icon: Wallet,
    name: "Paiement des commissions",
    title: "Payez vos apporteurs chaque mois, sans tableur ni virements à la main",
    metaTitle: "Paiement des commissions d'apporteurs d'affaires",
    metaDescription:
      "Chaque mois, Reffo regroupe les commissions dues, génère les relevés et vous permet de payer vos apporteurs hors plateforme ou automatiquement par prélèvement SEPA.",
    keywords: [
      "paiement commission apporteur d'affaires",
      "verser commission apporteur",
      "relevé de commissions",
      "paiement partenaires",
    ],
    summary:
      "Un relevé mensuel par apporteur, et deux façons de payer : par vos propres moyens ou automatiquement via Reffo.",
    intro:
      "Les commissions des affaires encaissées sont regroupées par mois et par apporteur. Vous voyez d'un coup d'œil qui payer et combien. Payez par virement puis marquez le mois comme payé, ou laissez Reffo prélever et reverser automatiquement.",
    mockup: "payments",
    sections: [
      {
        title: "Hors plateforme : vous gardez la main",
        body: "Vous payez vos apporteurs par virement avec vos outils habituels, puis vous marquez le mois comme payé. Reffo génère le relevé acquitté et l'apporteur le retrouve dans son espace, avec le détail affaire par affaire.",
      },
      {
        title: "Via Reffo : un seul prélèvement par mois",
        body: "Au jour que vous choisissez, Reffo prélève sur votre compte (SEPA) le total des commissions du mois et les reverse à chaque apporteur sur son compte bancaire, via Stripe. Vos apporteurs sont payés à l'heure, sans aucune saisie de votre part.",
        points: [
          "Un prélèvement SEPA unique, quel que soit le nombre d'apporteurs",
          "Virements automatiques vers chaque apporteur",
          "Frais de service transparents : 1 % des commissions versées, minimum 3,50 € par apporteur et par mois",
          "Relevé détaillé pour chaque paiement",
        ],
      },
      {
        title: "Des relevés clairs pour tout le monde",
        body: "Chaque relevé liste les affaires concernées, la base de calcul, le montant de la commission et la date de paiement. Votre comptabilité et vos apporteurs disposent du même document.",
      },
    ],
    faqs: [
      {
        question: "Quand les commissions sont-elles versées ?",
        answer:
          "Une fois par mois, pour les affaires dont votre client a payé la facture le mois précédent. Vous ne versez jamais de commission sur une affaire impayée.",
      },
      {
        question: "Combien coûte le paiement via Reffo ?",
        answer:
          "1 % du montant des commissions versées, avec un minimum de 3,50 € par apporteur et par mois. Le paiement hors plateforme est inclus dans l'abonnement, sans frais supplémentaires.",
      },
      {
        question: "Les apporteurs doivent-ils payer quelque chose ?",
        answer:
          "Non. L'espace apporteur et la réception des paiements sont gratuits pour vos apporteurs.",
      },
    ],
  },
  {
    slug: "espace-apporteur",
    icon: Smartphone,
    name: "Espace apporteur",
    title: "Un espace apporteur mobile pour recommander en 30 secondes",
    metaTitle: "Espace apporteur d'affaires : portail partenaire mobile",
    metaDescription:
      "Offrez à vos apporteurs d'affaires un portail mobile pour transmettre des recommandations, suivre leurs affaires, consulter leurs commissions et être notifiés en temps réel.",
    keywords: [
      "espace apporteur d'affaires",
      "portail partenaire",
      "application apporteur d'affaires",
      "plateforme de recommandation",
    ],
    summary:
      "Vos apporteurs transmettent, suivent et sont payés depuis leur téléphone. Gratuit pour eux.",
    intro:
      "Un apporteur motivé est un apporteur informé. Avec son espace, il transmet une recommandation depuis son téléphone, suit l'avancement de chaque affaire, voit ses commissions et ses paiements, et reçoit une notification à chaque étape importante.",
    mockup: "partner",
    sections: [
      {
        title: "Recommander devient un réflexe",
        body: "Le formulaire de recommandation est court et pensé pour le mobile : nom du prospect, société, coordonnées, besoin. Trente secondes entre deux rendez-vous, et la recommandation est dans votre pipeline.",
      },
      {
        title: "Notifications en temps réel",
        body: "Affaire signée, commission due, paiement effectué : l'apporteur est prévenu instantanément dans son espace. Il voit que ses recommandations comptent, et il en envoie d'autres.",
      },
      {
        title: "Une relation transparente",
        body: "L'apporteur consulte son contrat signé, le détail de chaque commission et ses relevés de paiement. Il renseigne lui-même ses coordonnées bancaires. Vous n'avez plus à faire le relais par e-mail.",
        points: [
          "Un seul compte pour travailler avec plusieurs entreprises",
          "Invitation par e-mail, inscription en deux minutes",
          "Accès gratuit et illimité pour l'apporteur",
        ],
      },
    ],
    faqs: [
      {
        question: "Mes apporteurs doivent-ils installer une application ?",
        answer:
          "Non. L'espace apporteur fonctionne dans le navigateur du téléphone ou de l'ordinateur, sans rien installer. Il a été conçu d'abord pour le mobile.",
      },
      {
        question: "Un apporteur peut-il travailler avec plusieurs entreprises ?",
        answer:
          "Oui. Un même compte apporteur peut être relié à plusieurs entreprises utilisant Reffo ; chaque relation garde son contrat, ses affaires et ses paiements.",
      },
      {
        question: "L'espace apporteur est-il payant ?",
        answer:
          "Non, il est entièrement gratuit pour les apporteurs. Seule l'entreprise qui anime le réseau s'abonne.",
      },
    ],
  },
  {
    slug: "statistiques",
    icon: BarChart3,
    name: "Statistiques",
    title: "Mesurez ce que vous rapporte votre réseau d'apporteurs",
    metaTitle: "Statistiques et ROI de votre réseau d'apporteurs d'affaires",
    metaDescription:
      "Affaires reçues, taux de conversion, chiffre d'affaires signé, coût des commissions : pilotez votre réseau d'apporteurs d'affaires avec des indicateurs fiables.",
    keywords: [
      "statistiques apporteurs d'affaires",
      "ROI apporteur d'affaires",
      "taux de conversion recommandations",
      "pilotage réseau partenaires",
    ],
    summary:
      "Conversion, CA signé, panier moyen, part du CA reversée : sachez enfin ce que rapporte chaque apporteur.",
    intro:
      "Vos apporteurs vous rapportent-ils vraiment de l'argent ? Le tableau de bord répond en un coup d'œil : volume de recommandations, taux de conversion, chiffre d'affaires signé, commissions générées et part du chiffre d'affaires reversée.",
    mockup: "analytics",
    sections: [
      {
        title: "Les indicateurs qui comptent",
        body: "Affaires reçues et signées, taux de conversion, chiffre d'affaires signé, panier moyen, délai moyen de signature, commissions générées. Chaque indicateur est comparé à la période précédente.",
      },
      {
        title: "Un entonnoir de conversion lisible",
        body: "Reçues, traitées, signées, encaissées : identifiez l'étape où les affaires se perdent et agissez au bon endroit, que ce soit la qualification des recommandations ou la relance commerciale.",
      },
      {
        title: "Le classement de vos apporteurs",
        body: "Repérez vos meilleurs apporteurs pour les récompenser, et ceux qui ont besoin d'être relancés ou formés. Le coût d'acquisition de chaque client devient enfin mesurable.",
      },
    ],
    faqs: [
      {
        question: "Comment mesurer le ROI d'un apporteur d'affaires ?",
        answer:
          "Comparez le chiffre d'affaires signé grâce à l'apporteur aux commissions versées. Reffo calcule automatiquement la part du chiffre d'affaires reversée, sur la période de votre choix.",
      },
      {
        question: "Sur quelle période les statistiques sont-elles calculées ?",
        answer:
          "Vous choisissez : 30 jours, 90 jours, 12 mois, l'année en cours ou depuis le début. Chaque indicateur est comparé à la période précédente de même durée.",
      },
    ],
  },
];

export const featureBySlug = (slug: string) => features.find((f) => f.slug === slug);
