import type { ComponentType } from "react";
import type { Faq } from "@/lib/seo";
import ApporteurDefinition from "./apporteur-affaires-definition";
import CommissionApporteur from "./commission-apporteur-affaires";
import ContratApporteur from "./contrat-apporteur-affaires";
import DevelopperReseau from "./developper-reseau-apporteurs";
import StatutFiscalite from "./statut-fiscalite-apporteur-affaires";

export type Guide = {
  slug: string;
  /** Short label (footer, cards). */
  shortTitle: string;
  /** H1. */
  title: string;
  metaTitle: string;
  description: string;
  keywords: string[];
  publishedAt: string;
  updatedAt: string;
  readingMinutes: number;
  /** Must match the `id` of each h2 in the body. */
  toc: { id: string; title: string }[];
  faqs: Faq[];
  /** Feature and guide slugs to cross-link at the end of the article. */
  related: { features: string[]; guides: string[] };
  Body: ComponentType;
};

export const guides: Guide[] = [
  {
    slug: "apporteur-affaires-definition",
    shortTitle: "Qu'est-ce qu'un apporteur d'affaires ?",
    title: "Apporteur d'affaires : définition, rôle et fonctionnement",
    metaTitle: "Apporteur d'affaires : définition, rôle et rémunération (guide 2027)",
    description:
      "Qu'est-ce qu'un apporteur d'affaires ? Définition, différence avec l'agent commercial, rémunération, cadre juridique et bonnes pratiques pour travailler avec des apporteurs.",
    keywords: [
      "apporteur d'affaires",
      "apporteur d'affaires définition",
      "c'est quoi un apporteur d'affaires",
      "rôle apporteur d'affaires",
      "apporteur d'affaires ou agent commercial",
    ],
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-12",
    readingMinutes: 8,
    toc: [
      { id: "definition", title: "Définition de l'apporteur d'affaires" },
      { id: "role", title: "Ce que fait (et ne fait pas) un apporteur" },
      { id: "differences", title: "Apporteur, agent commercial, VRP : les différences" },
      { id: "remuneration", title: "Comment est rémunéré un apporteur d'affaires ?" },
      { id: "cadre", title: "Le cadre juridique" },
      { id: "avantages", title: "Pourquoi travailler avec des apporteurs ?" },
      { id: "structurer", title: "Structurer son réseau d'apporteurs" },
    ],
    faqs: [
      {
        question: "Un particulier peut-il être apporteur d'affaires ?",
        answer:
          "Oui. Un salarié, un retraité ou un client peut recommander des prospects ponctuellement et percevoir une commission. Il doit déclarer ces revenus. Si l'activité devient habituelle, une immatriculation (par exemple en micro-entreprise) devient nécessaire.",
      },
      {
        question: "Faut-il un contrat pour travailler avec un apporteur d'affaires ?",
        answer:
          "La loi ne l'impose pas, mais un contrat écrit est fortement recommandé : il fixe la mission, la commission, son fait générateur et les délais de paiement, et limite les risques de litige ou de requalification.",
      },
      {
        question: "Quelle est la différence entre un apporteur d'affaires et un agent commercial ?",
        answer:
          "L'apporteur se limite à mettre en relation, de façon ponctuelle et indépendante. L'agent commercial est un mandataire permanent qui négocie, voire conclut, au nom de l'entreprise, avec un statut protecteur et une indemnité de fin de contrat.",
      },
      {
        question: "Combien gagne un apporteur d'affaires ?",
        answer:
          "Cela dépend entièrement du contrat : pourcentage du montant signé, montant fixe par affaire ou barème par paliers. La commission est le plus souvent fixée en fonction de la marge réalisée par l'entreprise sur l'affaire.",
      },
    ],
    related: {
      features: ["suivi-des-affaires", "commissions-apporteurs"],
      guides: ["contrat-apporteur-affaires", "commission-apporteur-affaires"],
    },
    Body: ApporteurDefinition,
  },
  {
    slug: "contrat-apporteur-affaires",
    shortTitle: "Contrat d'apporteur d'affaires",
    title: "Contrat d'apporteur d'affaires : clauses essentielles et pièges à éviter",
    metaTitle: "Contrat d'apporteur d'affaires : clauses indispensables et modèle",
    description:
      "Rédiger un contrat d'apporteur d'affaires solide : objet, commission, fait générateur, durée, exclusivité, confidentialité, RGPD. Les clauses essentielles et les risques de requalification.",
    keywords: [
      "contrat apporteur d'affaires",
      "modèle contrat apporteur d'affaires",
      "convention apporteur d'affaires",
      "clauses contrat apporteur",
      "requalification apporteur d'affaires",
    ],
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-12",
    readingMinutes: 9,
    toc: [
      { id: "pourquoi", title: "Pourquoi formaliser un contrat ?" },
      { id: "clauses", title: "Les clauses essentielles" },
      { id: "commission", title: "La clause de rémunération, au cœur du contrat" },
      { id: "requalification", title: "Éviter la requalification" },
      { id: "signature", title: "Signer en ligne : est-ce valable ?" },
      { id: "checklist", title: "Check-list avant signature" },
    ],
    faqs: [
      {
        question: "Un contrat d'apporteur d'affaires signé électroniquement est-il valable ?",
        answer:
          "Oui. Le Code civil reconnaît à l'écrit électronique la même valeur qu'à l'écrit papier, dès lors que l'auteur peut être identifié et que l'intégrité du document est garantie. Une signature électronique simple suffit en général pour ce type de contrat.",
      },
      {
        question: "Un contrat d'apporteur peut-il prévoir une exclusivité ?",
        answer:
          "C'est possible, mais à manier avec prudence : une exclusivité forte, associée à une mission permanente et à des objectifs, rapproche l'apporteur d'un agent commercial et augmente le risque de requalification.",
      },
      {
        question: "Que se passe-t-il si l'affaire est signée après la fin du contrat ?",
        answer:
          "Tout dépend du contrat. Il est recommandé de prévoir explicitement si les affaires présentées avant la résiliation, mais signées après, donnent droit à commission, et pendant combien de temps.",
      },
      {
        question: "Faut-il un contrat par apporteur ?",
        answer:
          "Oui, chaque apporteur signe son propre contrat. En revanche, vous pouvez utiliser le même modèle et le même barème pour tous, ce qui garantit l'égalité de traitement et simplifie la gestion.",
      },
    ],
    related: {
      features: ["contrat-apporteur-affaires", "commissions-apporteurs"],
      guides: ["commission-apporteur-affaires", "statut-fiscalite-apporteur-affaires"],
    },
    Body: ContratApporteur,
  },
  {
    slug: "commission-apporteur-affaires",
    shortTitle: "Calculer la commission d'un apporteur",
    title: "Commission d'apporteur d'affaires : comment la calculer et la fixer",
    metaTitle: "Commission apporteur d'affaires : calcul, taux et paliers",
    description:
      "Pourcentage, montant fixe ou paliers progressifs et rétroactifs : comment calculer la commission d'un apporteur d'affaires, quel taux fixer et quand la verser. Exemples chiffrés.",
    keywords: [
      "commission apporteur d'affaires",
      "calcul commission apporteur",
      "taux commission apporteur d'affaires",
      "pourcentage apporteur d'affaires",
      "commission par paliers",
      "rémunération apporteur d'affaires",
    ],
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-12",
    readingMinutes: 10,
    toc: [
      { id: "modes", title: "Les trois façons de rémunérer un apporteur" },
      { id: "paliers", title: "Paliers progressifs ou rétroactifs : l'exemple chiffré" },
      { id: "taux", title: "Quel taux de commission fixer ?" },
      { id: "assiette", title: "Sur quel montant calculer la commission ?" },
      { id: "versement", title: "Quand verser la commission ?" },
      { id: "facturation", title: "Facturation et TVA" },
    ],
    faqs: [
      {
        question: "Quel est le pourcentage habituel d'un apporteur d'affaires ?",
        answer:
          "Il n'existe pas de taux légal ou standard. Le taux dépend du secteur, de la marge de l'entreprise et du travail fourni par l'apporteur. La bonne méthode consiste à partir de la marge et du coût d'acquisition client que vous acceptez de payer.",
      },
      {
        question: "Quelle différence entre paliers progressifs et rétroactifs ?",
        answer:
          "En mode progressif, chaque affaire est commissionnée au taux du palier dans lequel elle tombe. En mode rétroactif, dès qu'un palier est atteint, son taux s'applique à toutes les affaires de la période, y compris les précédentes.",
      },
      {
        question: "La commission se calcule-t-elle sur le HT ou le TTC ?",
        answer:
          "Le plus souvent sur le montant hors taxes signé avec le client. Ce point doit être écrit noir sur blanc dans le contrat pour éviter toute discussion.",
      },
      {
        question: "Faut-il payer l'apporteur à la signature ou à l'encaissement ?",
        answer:
          "Payer après l'encaissement du client protège la trésorerie de l'entreprise et évite de rémunérer des affaires impayées. C'est le fonctionnement retenu par Reffo : la commission est calculée à la signature et devient due quand le client a payé.",
      },
    ],
    related: {
      features: ["commissions-apporteurs", "paiement-commissions"],
      guides: ["contrat-apporteur-affaires", "developper-reseau-apporteurs"],
    },
    Body: CommissionApporteur,
  },
  {
    slug: "statut-fiscalite-apporteur-affaires",
    shortTitle: "Statut et fiscalité de l'apporteur",
    title: "Statut et fiscalité de l'apporteur d'affaires : ce qu'il faut savoir",
    metaTitle: "Apporteur d'affaires : statut, fiscalité et obligations déclaratives",
    description:
      "Particulier ou professionnel, BNC ou BIC, TVA, déclaration DAS2, secteurs réglementés : les obligations fiscales et sociales liées à la rémunération d'un apporteur d'affaires.",
    keywords: [
      "statut apporteur d'affaires",
      "fiscalité apporteur d'affaires",
      "apporteur d'affaires particulier",
      "déclaration commission apporteur",
      "DAS2 apporteur d'affaires",
      "apporteur d'affaires micro-entreprise",
    ],
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-12",
    readingMinutes: 8,
    toc: [
      { id: "statut", title: "Quel statut pour un apporteur d'affaires ?" },
      { id: "particulier", title: "L'apporteur particulier, occasionnel" },
      { id: "professionnel", title: "L'apporteur professionnel" },
      { id: "entreprise", title: "Les obligations de l'entreprise qui rémunère" },
      { id: "reglementes", title: "Les secteurs réglementés" },
    ],
    faqs: [
      {
        question: "Un apporteur d'affaires doit-il créer une entreprise ?",
        answer:
          "Pas s'il intervient de manière occasionnelle : il déclare alors ses commissions dans sa déclaration de revenus. Dès que l'activité devient habituelle, il doit s'immatriculer, la micro-entreprise étant souvent la formule la plus simple.",
      },
      {
        question: "L'entreprise doit-elle déclarer les commissions versées ?",
        answer:
          "Oui, au-delà d'un certain montant. Les commissions versées à un même bénéficiaire qui dépassent 1 200 € sur l'année doivent être déclarées à l'administration fiscale via la déclaration DAS2.",
      },
      {
        question: "L'apporteur doit-il facturer la TVA ?",
        answer:
          "Un apporteur professionnel facture la TVA sauf s'il bénéficie de la franchise en base, auquel cas sa facture porte une mention spécifique. Un particulier occasionnel ne facture pas de TVA.",
      },
    ],
    related: {
      features: ["paiement-commissions", "contrat-apporteur-affaires"],
      guides: ["apporteur-affaires-definition", "commission-apporteur-affaires"],
    },
    Body: StatutFiscalite,
  },
  {
    slug: "developper-reseau-apporteurs",
    shortTitle: "Développer son réseau d'apporteurs",
    title: "Développer un réseau d'apporteurs d'affaires qui rapporte vraiment",
    metaTitle: "Comment trouver et motiver des apporteurs d'affaires : méthode",
    description:
      "Trouver des apporteurs d'affaires, les recruter, les motiver et les fidéliser : la méthode pour transformer la recommandation en canal d'acquisition régulier et mesurable.",
    keywords: [
      "trouver des apporteurs d'affaires",
      "réseau d'apporteurs d'affaires",
      "motiver ses apporteurs",
      "programme de parrainage B2B",
      "recommandation client",
      "animer un réseau de prescripteurs",
    ],
    publishedAt: "2026-12-12",
    updatedAt: "2026-12-12",
    readingMinutes: 9,
    toc: [
      { id: "qui", title: "Qui peut devenir votre apporteur ?" },
      { id: "offre", title: "Construire une offre qui donne envie" },
      { id: "onboarding", title: "Un démarrage sans friction" },
      { id: "confiance", title: "Créer la confiance : transparence et rapidité" },
      { id: "animer", title: "Animer le réseau dans la durée" },
      { id: "mesurer", title: "Mesurer ce que rapporte chaque apporteur" },
      { id: "erreurs", title: "Les erreurs qui tuent un programme d'apporteurs" },
    ],
    faqs: [
      {
        question: "Où trouver des apporteurs d'affaires ?",
        answer:
          "Les meilleurs apporteurs sont souvent déjà autour de vous : clients satisfaits, partenaires qui vendent un service complémentaire au vôtre, prescripteurs de votre secteur, anciens collaborateurs. Commencez par eux avant de recruter plus largement.",
      },
      {
        question: "Comment motiver un apporteur d'affaires ?",
        answer:
          "Une commission claire et attractive, un suivi transparent de chaque recommandation et un paiement rapide et régulier. Les paliers de commission récompensent les apporteurs les plus actifs.",
      },
      {
        question: "Combien d'apporteurs faut-il pour qu'un réseau fonctionne ?",
        answer:
          "Il n'y a pas de chiffre magique : dans la plupart des réseaux, une minorité d'apporteurs génère la majorité des affaires. L'important est de mesurer l'activité de chacun pour concentrer vos efforts sur les plus engagés.",
      },
    ],
    related: {
      features: ["espace-apporteur", "statistiques"],
      guides: ["commission-apporteur-affaires", "apporteur-affaires-definition"],
    },
    Body: DevelopperReseau,
  },
];

export const guideBySlug = (slug: string) => guides.find((g) => g.slug === slug);
