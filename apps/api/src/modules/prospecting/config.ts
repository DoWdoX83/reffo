import type { ProspectSector, ProspectVariant } from "@reffo/types";

/** NAF codes searched per sector (INSEE nomenclature, rev. 2). */
export const SECTOR_NAF: Record<ProspectSector, string[]> = {
  // Activités des agents et courtiers d'assurances
  insurance: ["66.22Z"],
  // Autres activités auxiliaires de services financiers (IOBSP, courtiers en crédit)
  credit: ["66.19B"],
};

export const SECTOR_LABEL: Record<ProspectSector, string> = {
  insurance: "courtage en assurance",
  credit: "courtage en crédit",
};

/** 66.19B is broad: the name must look like credit brokerage before any website visit. */
export const CREDIT_NAME_HINT =
  /courtag|courtier|credit|financement|finance|pret|immo|patrimoin|iobsp|hypothec|rachat/;

/** Employee brackets (INSEE "tranche d'effectif") from 1 to 49 people. */
export const SMALL_COMPANY_BRACKETS = new Set(["01", "02", "03", "11", "12"]);
export const SIZE_LABEL: Record<string, string> = {
  "00": "0 salarié",
  "01": "1 à 2 salariés",
  "02": "3 à 5 salariés",
  "03": "6 à 9 salariés",
  "11": "10 à 19 salariés",
  "12": "20 à 49 salariés",
  "21": "50 à 99 salariés",
  NN: "effectif non renseigné",
};
export const MAX_ESTABLISHMENTS = 15;

/** Signals looked for on websites; matched on lower-case text without accents. */
export const SIGNAL_PATTERNS = {
  partnerProgram:
    /apporteurs? d'?affaires?|programme (de )?partena|programme (d'?)?apporteur|prescripteurs?|parrainage|parrain|reseau de partenaires|devenir partenaire|devenez partenaire|espace partenaire/,
  paidReferrals:
    /commission|remuner|retrocession|prime de parrainage|honoraires? d'?apport|recompens|\d+ ?(€|euros?) (par|pour chaque|offerts?)|cheque cadeau/,
  recruitingPartners:
    /devenez (notre )?partenaire|rejoignez (notre )?reseau|nous recherchons des (partenaires|apporteurs|prescripteurs)|recrut\w* (des )?(apporteurs|partenaires|prescripteurs)|vous etes (agent immobilier|notaire|expert-comptable|cgp|promoteur)/,
  insurance:
    /courtier en assurances?|courtage (en|d'?) ?assurances?|assurance emprunteur|cabinet de courtage|intermediaire en assurance|mutuelle|prevoyance|orias/,
  credit:
    /courtier en credit|courtage (en|de) credit|credit immobilier|pret immobilier|iobsp|intermediaire en operations de banque|rachat de credit|courtier immobilier|financement immobilier/,
} as const;
export type SignalKey = keyof typeof SIGNAL_PATTERNS;

/** Links worth visiting on a company website (besides the home page). */
export const LINK_HINT =
  /mentions|legal|contact|partenai|apporteur|parrain|prescri|recrut|qui-sommes|a-propos|about|cabinet/;

/** Addresses never used for prospecting. */
export const EXCLUDED_LOCAL_PARTS =
  /^(no-?reply|ne-?pas-?repondre|dpo|rgpd|gdpr|privacy|abuse|postmaster|webmaster|hostmaster|admin|root|jobs?|recrutement|rh|candidature|reclamation|sinistres?|compta|comptabilite|factur\w*|support)$/;
export const ROLE_LOCAL_PARTS =
  /^(contact|info|infos|accueil|bonjour|hello|cabinet|courtage|courtier|commercial|direction|partenaires?|agence|secretariat|conseil)$/;
export const FREE_MAIL_DOMAINS = new Set([
  "gmail.com", "yahoo.fr", "yahoo.com", "hotmail.fr", "hotmail.com", "outlook.fr", "outlook.com",
  "live.fr", "orange.fr", "wanadoo.fr", "free.fr", "sfr.fr", "laposte.net", "icloud.com", "gmx.fr",
]);

/** Product facts the copywriter may use: all verified in the codebase. */
export const PRODUCT_FACTS = [
  "Reffo centralise les recommandations envoyées par vos apporteurs d'affaires.",
  "Chaque affaire recommandée est suivie dans un pipeline commercial, de la réception à la signature.",
  "Les règles de commission sont configurables (pourcentage, montant fixe, paliers).",
  "Les commissions peuvent être payées aux apporteurs via la plateforme (prélèvement SEPA unique, virements automatiques).",
  "Chaque apporteur dispose de son propre espace pour transmettre des affaires et suivre leur avancement et ses commissions.",
  "Partenaires et membres internes illimités.",
];
export const PRICE_FACT = "L'abonnement coûte 49 € HT par mois et par organisation (ou 490 € HT par an).";
export const PROFITABILITY_FACT =
  "Une seule affaire signée grâce à un apporteur rapporte en général au cabinet bien plus que l'abonnement mensuel.";

/** Variants that mention the price (when allowed) and the free trial. */
export const PRICED_VARIANTS: readonly ProspectVariant[] = ["C", "D", "E"];
export const TRIAL_VARIANTS: readonly ProspectVariant[] = ["B", "C", "D", "E"];

/** Phrases refused in generated e-mails (meetings, calls, pressure). */
export const FORBIDDEN_PATTERNS: [RegExp, string][] = [
  [/\bd[ée]mo(nstration)?s?\b/i, "propose une démonstration"],
  [/rendez-vous|\brdv\b/i, "propose un rendez-vous"],
  [/\bappel(er|ons|ez|s)?\b|t[ée]l[ée]phon/i, "propose un appel"],
  [/visio|\bzoom\b|\bteams\b|google meet|calendly/i, "propose une visioconférence"],
  [/urgent|derni[eè]re chance|plus que \d|offre limit[ée]e|d[ée]p[êe]chez|imm[ée]diatement|\bvite\b/i, "crée un faux sentiment d'urgence"],
  [/garanti|100 ?%|meilleur(e)? du march[ée]|n°1|num[ée]ro 1/i, "contient une promesse invérifiable"],
  [
    /\bvous (cherchez|recherchez|souhaitez|voulez|d[ée]sirez|avez besoin|rencontrez|[êe]tes à la recherche|aimeriez)\b/i,
    "prête une intention ou un besoin à l'entreprise",
  ],
  [/\bd[ée]couvrez\b|n'h[ée]sitez pas|r[ée]volution|\bbooster\b/i, "contient une formule publicitaire"],
  [/https?:\/\/|www\./i, "contient un lien (seul le lien Reffo est ajouté automatiquement)"],
  [/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i, "contient une adresse e-mail"],
  [/\+33|\b0[1-9](?:[ .-]?\d{2}){4}\b/, "contient un numéro de téléphone"],
];

export const CTA_PLACEHOLDER = "{{LIEN_REFFO}}";
export const BODY_MIN_WORDS = 55;
export const BODY_MAX_WORDS = 120;

/** Lower case without accents, for keyword matching. */
export function fold(text: string) {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[’`]/g, "'")
    .toLowerCase();
}
