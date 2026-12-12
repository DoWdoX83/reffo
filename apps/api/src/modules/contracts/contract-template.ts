import "server-only";
import type {
  CommissionBasis,
  CommissionTier,
  CommissionTiers,
  ContractContent,
  CurrencyCode,
} from "@reffo/types";
import { formatMoney } from "@reffo/utils";

export type RuleTerms = {
  name: string;
  version: number;
  basis: CommissionBasis;
  ratePercent: number | null;
  fixedAmountMinor: number | null;
  minAmountMinor: number | null;
  maxAmountMinor: number | null;
  tiered: CommissionTiers | null;
  currency: CurrencyCode;
};

const rate = (value: number) =>
  `${new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 4 }).format(value)} %`;

const ordinal = (n: number) => (n === 1 ? "1re" : `${n}e`);

const PERIODS: Record<CommissionTiers["period"], string> = {
  none: "depuis le début de la relation",
  year: "au cours de chaque année civile",
  quarter: "au cours de chaque trimestre civil",
  month: "au cours de chaque mois civil",
};

function percentageText(
  ratePercent: number,
  min: number | null,
  max: number | null,
  money: (minor: number) => string,
  deal = "de l'affaire",
) {
  const base = `${rate(ratePercent)} du montant hors taxes ${deal}`;
  const bounds = [
    min != null ? `avec un minimum de ${money(min)}` : null,
    max != null ? `dans la limite de ${money(max)} par affaire` : null,
  ].filter(Boolean);
  return bounds.length ? `${base}, ${bounds.join(" et ")}` : base;
}

function tierAmount(tier: CommissionTier, money: (minor: number) => string) {
  return tier.kind === "fixed"
    ? `${money(tier.fixedAmountMinor ?? 0)} hors taxes par affaire`
    : percentageText(tier.ratePercent ?? 0, tier.minAmountMinor, tier.maxAmountMinor, money);
}

function tierRange(
  tiered: CommissionTiers,
  index: number,
  money: (minor: number) => string,
): string {
  const tier = tiered.tiers[index]!;
  const next = tiered.tiers[index + 1];
  if (tiered.metric === "deal_count") {
    if (!next) return `À partir de la ${ordinal(tier.from)} affaire signée`;
    return next.from - 1 === tier.from
      ? `Pour la ${ordinal(tier.from)} affaire signée`
      : `De la ${ordinal(tier.from)} à la ${ordinal(next.from - 1)} affaire signée`;
  }
  if (index === 0 && next) return `Chiffre d'affaires cumulé inférieur à ${money(next.from)}`;
  if (!next) return `Chiffre d'affaires cumulé d'au moins ${money(tier.from)}`;
  return `Chiffre d'affaires cumulé de ${money(tier.from)} à moins de ${money(next.from)}`;
}

/** Commission terms as contract text: a one-line summary and, for tiers, one line per tier. */
export function commissionTerms(terms: RuleTerms): { summary: string; details: string[] } {
  const money = (minor: number) => formatMoney(minor, terms.currency);
  if (terms.basis === "fixed") {
    return {
      summary: `une somme forfaitaire de ${money(terms.fixedAmountMinor ?? 0)} hors taxes par affaire signée`,
      details: [],
    };
  }
  if (terms.basis !== "tiered" || !terms.tiered) {
    return {
      summary: percentageText(
        terms.ratePercent ?? 0,
        terms.minAmountMinor,
        terms.maxAmountMinor,
        money,
        "de chaque affaire signée",
      ),
      details: [],
    };
  }

  const tiered = terms.tiered;
  const metric =
    tiered.metric === "deal_count"
      ? `du nombre d'affaires signées apportées par l'Apporteur ${PERIODS[tiered.period]}`
      : `du chiffre d'affaires hors taxes cumulé des affaires signées apportées par l'Apporteur ${PERIODS[tiered.period]}, affaire concernée incluse`;
  const rule =
    tiered.mode === "progressive"
      ? "Chaque affaire est rémunérée selon le palier dans lequel elle se situe."
      : "Lorsqu'une affaire fait atteindre un palier supérieur, les affaires déjà signées au cours de la même période sont recalculées selon ce palier ; le complément éventuel est ajouté à la commission de cette affaire. Les commissions déjà acquises ne sont jamais réduites.";
  return {
    summary: `une commission déterminée par paliers, en fonction ${metric}`,
    details: [
      ...tiered.tiers.map(
        (tier, index) => `${tierRange(tiered, index, money)} : ${tierAmount(tier, money)}.`,
      ),
      rule,
    ],
  };
}

const PAYOUT_SUMMARY =
  "La commission est acquise à la signature de l'Affaire apportée. Son versement est déclenché manuellement par l'Entreprise depuis la plateforme Reffo.";

export function buildContractContent(input: {
  company: ContractContent["company"];
  partner: ContractContent["partner"];
  terms: RuleTerms;
}): ContractContent {
  const { company, partner, terms } = input;
  const companyName = company.legalName ?? company.name;
  const { summary, details } = commissionTerms(terms);

  return {
    title: "Contrat d'apporteur d'affaires",
    generatedAt: new Date().toISOString(),
    company,
    partner,
    commission: {
      ruleName: terms.name,
      version: terms.version,
      basis: terms.basis,
      summary,
      payoutSummary: PAYOUT_SUMMARY,
    },
    articles: [
      {
        title: "Article 1 — Objet",
        paragraphs: [
          `Le présent contrat a pour objet de définir les conditions dans lesquelles l'Apporteur présente à ${companyName} (ci-après « l'Entreprise ») des prospects susceptibles de conclure avec elle un contrat (ci-après une « Affaire »).`,
          "L'Apporteur agit uniquement en qualité d'intermédiaire : il n'a pas le pouvoir de négocier ni de conclure des contrats au nom et pour le compte de l'Entreprise.",
        ],
      },
      {
        title: "Article 2 — Transmission des affaires",
        paragraphs: [
          "Les prospects sont transmis par l'Apporteur au moyen de la plateforme Reffo. Seules les Affaires transmises par ce moyen et acceptées par l'Entreprise ouvrent droit à commission.",
          "L'Apporteur garantit avoir recueilli l'accord préalable de chaque prospect pour la transmission de ses coordonnées à l'Entreprise.",
          "Un prospect déjà connu de l'Entreprise ou déjà transmis par un autre apporteur à la date de transmission n'ouvre pas droit à commission.",
        ],
      },
      {
        title: "Article 3 — Rémunération",
        paragraphs: [
          details.length
            ? `En contrepartie de son intervention, l'Apporteur perçoit ${summary} :`
            : `En contrepartie de son intervention, l'Apporteur perçoit une commission égale à ${summary}.`,
          ...details,
          "La commission n'est due qu'en cas de signature effective de l'Affaire entre l'Entreprise et le prospect présenté. Elle s'entend hors taxes ; la TVA éventuellement applicable s'y ajoute.",
          "En cas d'annulation, de résolution ou de non-paiement de l'Affaire par le client, la commission correspondante n'est pas due ou est remboursée à l'Entreprise.",
        ],
      },
      {
        title: "Article 4 — Modalités de paiement",
        paragraphs: [
          PAYOUT_SUMMARY,
          "Les commissions sont versées par virement sur le compte bancaire renseigné par l'Apporteur, le cas échéant par l'intermédiaire du prestataire de paiement de la plateforme Reffo. Le détail des affaires et des commissions est consultable à tout moment dans l'espace de chaque partie.",
        ],
      },
      {
        title: "Article 5 — Indépendance",
        paragraphs: [
          "L'Apporteur exerce son activité en toute indépendance, sans lien de subordination avec l'Entreprise. Il organise librement son activité et supporte seul les frais engagés.",
          "L'Apporteur fait son affaire de ses obligations fiscales, sociales et déclaratives au titre des sommes perçues.",
        ],
      },
      {
        title: "Article 6 — Confidentialité et données personnelles",
        paragraphs: [
          "Chaque partie s'engage à garder confidentielles les informations échangées dans le cadre du présent contrat.",
          "Les données personnelles des prospects sont traitées conformément au Règlement (UE) 2016/679 (RGPD). L'Apporteur ne transmet que les données nécessaires et s'interdit toute autre utilisation.",
        ],
      },
      {
        title: "Article 7 — Durée et résiliation",
        paragraphs: [
          "Le présent contrat prend effet à la date de la dernière signature, pour une durée indéterminée.",
          "Chaque partie peut y mettre fin à tout moment, sous réserve d'un préavis d'un (1) mois notifié par écrit. Les commissions relatives aux Affaires transmises avant la fin du contrat et signées dans les six (6) mois suivants restent dues.",
        ],
      },
      {
        title: "Article 8 — Signature électronique",
        paragraphs: [
          "Les parties conviennent de signer le présent contrat par voie électronique, au moyen d'une signature électronique avancée au sens du Règlement (UE) n° 910/2014 (eIDAS) : chaque signataire est authentifié sur la plateforme Reffo et confirme sa signature par un code à usage unique envoyé à son adresse e-mail.",
          "Le contenu du contrat est figé et identifié par son empreinte SHA-256, reproduite dans le dossier de preuve avec l'identité des signataires, la date et l'heure de signature, l'adresse IP et le navigateur utilisés. Les parties reconnaissent à ce dossier la même valeur probante qu'un écrit signé à la main.",
        ],
      },
      {
        title: "Article 9 — Droit applicable",
        paragraphs: [
          "Le présent contrat est soumis au droit français. À défaut d'accord amiable, tout litige relatif à son interprétation ou à son exécution relève des tribunaux compétents du ressort du siège de l'Entreprise.",
        ],
      },
    ],
  };
}
