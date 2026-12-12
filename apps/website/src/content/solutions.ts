import {
  Briefcase,
  Building2,
  Calculator,
  Code2,
  ShieldCheck,
  SunMedium,
  type LucideIcon,
} from "lucide-react";
import type { Faq } from "@/lib/seo";

export type Solution = {
  slug: string;
  icon: LucideIcon;
  name: string;
  title: string;
  metaTitle: string;
  metaDescription: string;
  keywords: string[];
  intro: string;
  /** Who typically brings deals in this industry. */
  referrers: string[];
  pains: string[];
  sections: { title: string; body: string }[];
  example: { label: string; rule: string; detail: string };
  caution?: string;
  faqs: Faq[];
};

export const solutions: Solution[] = [
  {
    slug: "courtage-assurance",
    icon: ShieldCheck,
    name: "Courtage en assurance",
    title: "Gérez les apporteurs d'affaires de votre cabinet de courtage",
    metaTitle: "Logiciel apporteurs d'affaires pour courtiers en assurance",
    metaDescription:
      "Courtiers en assurance : suivez les recommandations de vos indicateurs d'affaires (experts-comptables, agents immobiliers, concessionnaires), calculez et versez leurs commissions.",
    keywords: [
      "apporteur d'affaires assurance",
      "indicateur d'affaires assurance",
      "commission apporteur courtier",
      "logiciel courtier apporteurs",
    ],
    intro:
      "Experts-comptables, agents immobiliers, garagistes, conseillers en gestion de patrimoine : vos meilleurs clients arrivent souvent par recommandation. Reffo structure ce réseau de prescripteurs, du signalement du prospect jusqu'au versement de la commission.",
    referrers: [
      "Experts-comptables et conseillers",
      "Agents immobiliers et syndics",
      "Concessionnaires et garagistes",
      "Clients satisfaits",
    ],
    pains: [
      "Des recommandations reçues par téléphone et jamais tracées",
      "Des commissions calculées à la main, contrat par contrat",
      "Aucune visibilité sur les prescripteurs qui rapportent vraiment",
    ],
    sections: [
      {
        title: "Des indicateurs bien cadrés",
        body: "Le contrat généré par Reffo limite la mission de l'apporteur à la mise en relation : il signale un prospect, votre cabinet conseille et présente les garanties. Vous gardez une trace écrite de ce cadre pour chaque partenaire.",
      },
      {
        title: "Une commission versée sur des contrats réellement encaissés",
        body: "La commission est calculée quand le contrat est signé, puis devient due quand la prime est encaissée. Vous ne rémunérez jamais une souscription qui n'a pas abouti.",
      },
      {
        title: "Des prescripteurs qui recommandent davantage",
        body: "Chaque prescripteur suit ses recommandations depuis son téléphone et reçoit une notification à la signature. La transparence entretient la relation, et la relation génère des recommandations.",
      },
    ],
    example: {
      label: "Exemple de barème",
      rule: "Montant fixe par contrat signé",
      detail: "120 € par contrat signé, versés une fois la première prime encaissée.",
    },
    caution:
      "Dans l'assurance, l'apporteur qui se limite à mettre en relation (indicateur) n'exerce pas d'activité d'intermédiation. Dès qu'il présente ou propose un contrat, une immatriculation ORIAS est exigée. Faites valider votre dispositif par votre conseil.",
    faqs: [
      {
        question: "Un courtier peut-il rémunérer un apporteur d'affaires ?",
        answer:
          "Oui, à condition que l'apporteur se limite à mettre en relation le prospect avec le cabinet, sans présenter ni proposer de contrat d'assurance. Au-delà, il devient intermédiaire et doit être immatriculé à l'ORIAS.",
      },
      {
        question: "Comment rémunérer un indicateur d'affaires en assurance ?",
        answer:
          "Le plus souvent par un montant fixe par contrat signé, ou un pourcentage de la première prime annuelle. Reffo gère les deux, ainsi que des paliers pour récompenser les prescripteurs les plus actifs.",
      },
    ],
  },
  {
    slug: "immobilier",
    icon: Building2,
    name: "Immobilier",
    title: "Animez votre réseau d'apporteurs dans l'immobilier",
    metaTitle: "Logiciel apporteurs d'affaires pour l'immobilier",
    metaDescription:
      "Agences, promoteurs, courtiers en crédit : centralisez les recommandations de vos apporteurs d'affaires immobiliers, suivez les ventes et versez les commissions en toute transparence.",
    keywords: [
      "apporteur d'affaires immobilier",
      "commission apporteur immobilier",
      "réseau d'apporteurs immobilier",
      "rémunération apporteur agence immobilière",
    ],
    intro:
      "Un mandat de vente, un acquéreur, un investisseur : dans l'immobilier, une bonne recommandation vaut de l'or. Reffo vous aide à transformer votre entourage professionnel en réseau d'apporteurs organisé et motivé.",
    referrers: [
      "Notaires, diagnostiqueurs, artisans",
      "Gardiens et syndics",
      "Conseillers en gestion de patrimoine",
      "Anciens clients",
    ],
    pains: [
      "Des cycles de vente longs : l'apporteur ne sait pas où en est son affaire",
      "Des commissions versées des mois plus tard, sans suivi",
      "Des désaccords sur l'origine d'un mandat",
    ],
    sections: [
      {
        title: "L'origine de chaque affaire, horodatée",
        body: "Chaque recommandation reçoit une référence et une date. En cas de doute sur l'origine d'un mandat ou d'un acquéreur, l'historique tranche.",
      },
      {
        title: "Un suivi adapté aux cycles longs",
        body: "Entre le mandat, le compromis et l'acte, plusieurs mois peuvent passer. L'apporteur suit chaque étape depuis son espace, et la commission ne devient due qu'à l'encaissement de vos honoraires.",
      },
      {
        title: "Des barèmes au pourcentage avec plafond",
        body: "Rémunérez vos apporteurs en pourcentage de vos honoraires HT, avec un minimum et un plafond par affaire, ou au forfait. Le calcul est automatique et identique pour tous.",
      },
    ],
    example: {
      label: "Exemple de barème",
      rule: "Pourcentage des honoraires HT",
      detail: "10 % des honoraires d'agence, minimum 300 €, plafond 2 000 € par vente.",
    },
    caution:
      "En transaction immobilière (loi Hoguet), l'apporteur non titulaire de la carte professionnelle doit se limiter à une simple mise en relation, sans négociation ni visite. Faites valider vos contrats par votre conseil.",
    faqs: [
      {
        question: "Une agence immobilière peut-elle payer un apporteur d'affaires ?",
        answer:
          "Oui, pour une simple mise en relation, la commission étant versée par l'agence sur ses propres honoraires. L'apporteur ne doit pas négocier, faire visiter ni rédiger d'actes, ce qui relève de la carte professionnelle.",
      },
      {
        question: "Quel pourcentage pour un apporteur d'affaires immobilier ?",
        answer:
          "On observe généralement entre 10 % et 25 % des honoraires de l'agence, ou un forfait. Le bon niveau dépend de votre marge et du travail réellement fourni par l'apporteur.",
      },
    ],
  },
  {
    slug: "agences-web-esn",
    icon: Code2,
    name: "Agences web & ESN",
    title: "Développez votre agence ou votre ESN grâce aux recommandations",
    metaTitle: "Programme d'apporteurs d'affaires pour agences web et ESN",
    metaDescription:
      "Agences digitales, studios, ESN et freelances : lancez un programme d'apporteurs d'affaires rentable, avec commissions par paliers et suivi des projets recommandés.",
    keywords: [
      "apporteur d'affaires agence web",
      "apporteur d'affaires ESN",
      "programme partenaires agence",
      "commission apporteur prestation informatique",
    ],
    intro:
      "Freelances, éditeurs de logiciels, consultants, anciens clients : votre écosystème croise chaque semaine des entreprises qui ont besoin d'un site, d'une application ou d'une équipe. Reffo transforme ces contacts en un programme d'apporteurs structuré.",
    referrers: [
      "Freelances et consultants",
      "Éditeurs et intégrateurs partenaires",
      "Anciens clients et salariés",
      "Agences complémentaires",
    ],
    pains: [
      "Des projets apportés oralement, sans trace",
      "Des commissions négociées au cas par cas",
      "Impossible de savoir quels partenaires rapportent",
    ],
    sections: [
      {
        title: "Des paliers qui récompensent la récurrence",
        body: "10 % sur les deux premiers projets, 15 % ensuite : les paliers par nombre d'affaires ou par chiffre d'affaires encouragent vos partenaires à revenir vers vous plutôt que vers un concurrent.",
      },
      {
        title: "Un programme partenaires sans développement",
        body: "Invitation, contrat, espace partenaire, suivi des projets, paiements : vous lancez votre programme en une après-midi, sans construire d'outil interne.",
      },
      {
        title: "Une rentabilité mesurée",
        body: "Part du chiffre d'affaires reversée, taux de conversion par partenaire, panier moyen : vous savez exactement ce que coûte un client apporté, comparé à vos autres canaux.",
      },
    ],
    example: {
      label: "Exemple de barème",
      rule: "Paliers selon le nombre de projets signés dans l'année",
      detail: "10 % du montant HT pour les projets 1 et 2, puis 15 % à partir du 3e, plafond 5 000 € par projet.",
    },
    faqs: [
      {
        question: "Quelle commission pour un apporteur d'affaires dans le numérique ?",
        answer:
          "Entre 5 % et 15 % du montant HT du projet est la fourchette la plus courante, parfois limitée à la première année pour les contrats récurrents. Les paliers permettent de mieux rémunérer les partenaires réguliers.",
      },
      {
        question: "Comment lancer un programme partenaires dans une agence ?",
        answer:
          "Définissez un barème simple, un contrat clair et un moyen facile de transmettre une recommandation. Ensuite, informez vos partenaires régulièrement de l'avancement de leurs affaires : c'est ce qui entretient leur motivation.",
      },
    ],
  },
  {
    slug: "energie-renovation",
    icon: SunMedium,
    name: "Énergie & rénovation",
    title: "Multipliez les chantiers grâce à votre réseau d'apporteurs",
    metaTitle: "Apporteurs d'affaires pour installateurs solaires et rénovation",
    metaDescription:
      "Installateurs photovoltaïques, pompes à chaleur, rénovation énergétique : suivez les recommandations de vos apporteurs, du devis à l'encaissement, et payez les commissions chaque mois.",
    keywords: [
      "apporteur d'affaires photovoltaïque",
      "apporteur d'affaires rénovation énergétique",
      "apporteur d'affaires pompe à chaleur",
      "commission apporteur panneaux solaires",
    ],
    intro:
      "Artisans, électriciens, agents commerciaux indépendants, clients équipés : dans l'énergie et la rénovation, les recommandations de proximité convertissent bien mieux que la publicité. Reffo vous aide à les organiser et à les rémunérer au juste prix.",
    referrers: [
      "Artisans et électriciens",
      "Agents commerciaux indépendants",
      "Clients déjà équipés",
      "Commerces et réseaux locaux",
    ],
    pains: [
      "Beaucoup de recommandations, peu de suivi",
      "Des commissions versées avant l'encaissement du chantier",
      "Des apporteurs qui ne savent pas si leur prospect a signé",
    ],
    sections: [
      {
        title: "Commission due après encaissement",
        body: "Entre la signature du devis, les aides et la pose, le paiement peut tarder. Avec Reffo, la commission devient due seulement quand votre client a payé : vous ne prenez aucun risque de trésorerie.",
      },
      {
        title: "Des montants fixes par équipement",
        body: "Un forfait par installation est souvent plus simple à expliquer qu'un pourcentage. Créez un barème par type d'équipement et appliquez-le à chaque apporteur.",
      },
      {
        title: "Des apporteurs motivés et informés",
        body: "Chaque apporteur suit ses recommandations depuis son téléphone et reçoit une notification à la signature puis au paiement de sa commission.",
      },
    ],
    example: {
      label: "Exemple de barème",
      rule: "Montant fixe par chantier signé",
      detail: "250 € par chantier signé, versés une fois le client encaissé.",
    },
    caution:
      "Le démarchage téléphonique et la rénovation énergétique sont strictement encadrés. Vos apporteurs ne doivent transmettre que des prospects ayant accepté d'être recontactés : le formulaire Reffo leur fait confirmer ce consentement.",
    faqs: [
      {
        question: "Combien payer un apporteur d'affaires pour des panneaux solaires ?",
        answer:
          "La pratique va de 150 € à 500 € par installation selon la puissance, ou 3 % à 8 % du montant HT. Un montant fixe versé après encaissement est le plus simple à gérer.",
      },
      {
        question: "Comment éviter les litiges avec les apporteurs ?",
        answer:
          "Un contrat écrit, une référence datée pour chaque recommandation et une règle claire sur le moment du paiement. Reffo réunit les trois.",
      },
    ],
  },
  {
    slug: "expertise-comptable-conseil",
    icon: Calculator,
    name: "Expertise comptable & conseil",
    title: "Structurez les recommandations de votre cabinet",
    metaTitle: "Apporteurs d'affaires pour cabinets d'expertise comptable et de conseil",
    metaDescription:
      "Cabinets d'expertise comptable, avocats d'affaires, conseil : organisez vos partenariats de recommandation et suivez les missions apportées par votre réseau.",
    keywords: [
      "apporteur d'affaires expert-comptable",
      "apporteur d'affaires cabinet de conseil",
      "partenariat de recommandation",
      "prescripteurs cabinet",
    ],
    intro:
      "Banquiers, notaires, courtiers, consultants : les cabinets vivent de la recommandation. Reffo donne un cadre clair à ces partenariats, que vous rémunériez vos prescripteurs ou que vous suiviez simplement ce qu'ils vous apportent.",
    referrers: [
      "Banquiers et chargés d'affaires",
      "Notaires et avocats",
      "Courtiers et CGP",
      "Clients dirigeants",
    ],
    pains: [
      "Des prescripteurs remerciés de façon informelle, sans règle",
      "Aucune mesure du chiffre d'affaires apporté par chaque partenaire",
      "Une relation difficile à entretenir dans la durée",
    ],
    sections: [
      {
        title: "Un cadre écrit pour chaque partenariat",
        body: "Le contrat fixe la mission de mise en relation et la rémunération éventuelle. Vous restez dans le respect de vos règles déontologiques, que vous pouvez faire valider par votre conseil.",
      },
      {
        title: "Un suivi des missions apportées",
        body: "Chaque mission recommandée est tracée, de la prise de contact à la lettre de mission. Vous savez quel partenaire vous apporte quels clients, et pour quel chiffre d'affaires.",
      },
      {
        title: "Une relation qui dure",
        body: "Le partenaire voit l'avancement de ses recommandations et est prévenu à la signature. Il sait que sa confiance est respectée, et il continue de recommander.",
      },
    ],
    example: {
      label: "Exemple de barème",
      rule: "Pourcentage de la première année d'honoraires",
      detail: "10 % des honoraires HT de la première année, plafond 1 500 € par client.",
    },
    caution:
      "Certaines professions réglementées encadrent ou interdisent la rétrocession d'honoraires à des tiers. Vérifiez les règles de votre ordre avant de rémunérer un apporteur.",
    faqs: [
      {
        question: "Un expert-comptable peut-il rémunérer un apporteur d'affaires ?",
        answer:
          "Les règles déontologiques de la profession encadrent strictement ce point : renseignez-vous auprès de votre ordre. Reffo reste utile sans rémunération, pour tracer et mesurer les recommandations de vos partenaires.",
      },
      {
        question: "Peut-on utiliser Reffo sans verser de commission ?",
        answer:
          "Oui. Vous pouvez suivre les affaires apportées par chaque partenaire et mesurer leur valeur, même si vous les remerciez autrement qu'avec une commission.",
      },
    ],
  },
  {
    slug: "recrutement-services-b2b",
    icon: Briefcase,
    name: "Recrutement & services B2B",
    title: "Faites de votre réseau une source régulière de nouveaux clients",
    metaTitle: "Apporteurs d'affaires pour cabinets de recrutement et services B2B",
    metaDescription:
      "Cabinets de recrutement, intérim, formation, services aux entreprises : rémunérez vos apporteurs d'affaires au pourcentage ou par paliers, suivez chaque client apporté.",
    keywords: [
      "apporteur d'affaires recrutement",
      "apporteur d'affaires services B2B",
      "apporteur d'affaires formation",
      "commission apporteur cabinet de recrutement",
    ],
    intro:
      "Consultants indépendants, anciens candidats placés, partenaires RH : votre réseau connaît des entreprises qui recrutent ou cherchent un prestataire. Reffo vous permet de récompenser chaque client apporté, simplement et sans erreur.",
    referrers: [
      "Consultants RH indépendants",
      "Candidats placés et alumni",
      "Organismes de formation partenaires",
      "Dirigeants clients",
    ],
    pains: [
      "Des recommandations éparpillées entre e-mails et LinkedIn",
      "Des commissions oubliées ou payées en retard",
      "Aucun moyen de comparer vos partenaires",
    ],
    sections: [
      {
        title: "Des commissions sur le chiffre d'affaires réel",
        body: "La commission se calcule sur le montant HT de la mission signée et devient due à l'encaissement de votre facture. Pas de commission sur une mission annulée ou impayée.",
      },
      {
        title: "Des paliers selon le chiffre d'affaires apporté",
        body: "Récompensez vos meilleurs partenaires avec un taux qui augmente au-delà d'un certain chiffre d'affaires cumulé sur l'année, en mode progressif ou rétroactif.",
      },
      {
        title: "Un versement mensuel simple",
        body: "Chaque mois, Reffo regroupe les commissions dues par partenaire. Vous payez par virement ou en un seul prélèvement, et chaque partenaire reçoit son relevé.",
      },
    ],
    example: {
      label: "Exemple de barème",
      rule: "Paliers selon le chiffre d'affaires apporté dans l'année",
      detail: "8 % jusqu'à 30 000 € de CA cumulé, puis 12 % au-delà, en mode progressif.",
    },
    faqs: [
      {
        question: "Quelle commission pour un apporteur d'affaires en recrutement ?",
        answer:
          "Souvent 10 % à 20 % des honoraires du recrutement, versés après la période d'essai ou l'encaissement. Reffo calcule la commission à la signature et ne la rend due qu'après paiement.",
      },
      {
        question: "Un salarié peut-il être apporteur d'affaires ?",
        answer:
          "Un salarié peut être apporteur d'affaires pour une autre entreprise, sous réserve de son contrat de travail (clauses d'exclusivité ou de non-concurrence). Pour sa propre entreprise, on parle plutôt de prime de cooptation.",
      },
    ],
  },
];

export const solutionBySlug = (slug: string) => solutions.find((s) => s.slug === slug);
