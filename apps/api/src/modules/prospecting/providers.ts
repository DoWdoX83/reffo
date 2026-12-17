import "server-only";
import type { ProspectSector, ProspectingSettings } from "@reffo/types";
import { env } from "@/config/env";
import {
  CREDIT_NAME_HINT,
  MAX_ESTABLISHMENTS,
  SECTOR_NAF,
  SIZE_LABEL,
  SMALL_COMPANY_BRACKETS,
  fold,
} from "./config";
import { normalizeDomain, normalizeSiren } from "./normalize";
import { blockApi, consumeApi, suspendAgent } from "./store";

export type DiscoveredCompany = {
  siren: string;
  name: string;
  /** Legal, commercial and sign names, used to look for the website. */
  names: string[];
  /** Surnames of the registered managers (public registry data), used only to guess the domain. */
  people: string[];
  nafCode: string;
  sector: ProspectSector;
  sizeBracket: string | null;
  establishments: number | null;
  address: string | null;
  postalCode: string | null;
  city: string | null;
  sourceUrl: string;
  provider: string;
};

export type DiscoveryCursor = { dep: number; page: number };

export interface DiscoveryProvider {
  key: string;
  discover(
    sector: ProspectSector,
    cursor: DiscoveryCursor,
  ): Promise<{ companies: DiscoveredCompany[]; next: DiscoveryCursor }>;
}

export interface WebsiteFinder {
  key: string;
  findWebsite(company: DiscoveredCompany | { name: string; city: string | null }, campaignId: string | null): Promise<string[]>;
}

export class ProviderStopError extends Error {}

// ---------------------------------------------------------------------------
// API Recherche d'entreprises (data.gouv.fr, Licence Ouverte 2.0, INSEE Sirene + RNE)
// ---------------------------------------------------------------------------

const DEPARTMENTS = [
  ...Array.from({ length: 95 }, (_, i) => String(i + 1).padStart(2, "0")).filter((d) => d !== "20"),
  "2A", "2B", "971", "972", "973", "974", "976",
];
const PER_PAGE = 25;
const MAX_PAGES_PER_DEPARTMENT = 40;

export type RechercheResult = {
  siren: string;
  nom_complet: string;
  nom_raison_sociale: string | null;
  sigle: string | null;
  activite_principale: string | null;
  categorie_entreprise: string | null;
  etat_administratif: string;
  statut_diffusion: string | null;
  opposition_diffusion_commerciale?: boolean | null;
  tranche_effectif_salarie: string | null;
  nombre_etablissements_ouverts: number | null;
  complements?: { est_entrepreneur_individuel?: boolean | null } | null;
  dirigeants?: { type_dirigeant?: string | null; nom?: string | null }[] | null;
  siege?: {
    adresse?: string | null;
    code_postal?: string | null;
    libelle_commune?: string | null;
    etat_administratif?: string | null;
    code_pays_etranger?: string | null;
    nom_commercial?: string | null;
    liste_enseignes?: string[] | null;
    tranche_effectif_salarie?: string | null;
  } | null;
};

/** Business rules applied to registry data before anything else is fetched. */
export function acceptRegistryCompany(r: RechercheResult, sector: ProspectSector): string | null {
  if (r.etat_administratif !== "A" || (r.siege?.etat_administratif && r.siege.etat_administratif !== "A")) {
    return "inactive";
  }
  if (r.statut_diffusion && r.statut_diffusion !== "O") return "not_public";
  if (r.opposition_diffusion_commerciale) return "commercial_opposition";
  if (r.complements?.est_entrepreneur_individuel) return "individual";
  if (r.siege?.code_pays_etranger) return "foreign";
  if (r.categorie_entreprise && r.categorie_entreprise !== "PME") return "too_large";
  const bracket = r.tranche_effectif_salarie ?? r.siege?.tranche_effectif_salarie ?? "NN";
  if (bracket !== "NN" && bracket !== "00" && !SMALL_COMPANY_BRACKETS.has(bracket)) return "too_large";
  if ((r.nombre_etablissements_ouverts ?? 1) > MAX_ESTABLISHMENTS) return "too_large";
  if (!SECTOR_NAF[sector].includes(r.activite_principale ?? "")) return "sector";
  const names = fold([r.nom_complet, r.siege?.nom_commercial ?? "", ...(r.siege?.liste_enseignes ?? [])].join(" "));
  if (/\bbanque\b|\bbank\b|caisse d'epargne|credit agricole|credit mutuel|mutuelle generale/.test(names)) {
    return "bank_or_insurer";
  }
  if (sector === "credit" && !CREDIT_NAME_HINT.test(names)) return "sector";
  return null;
}

/** Surnames of natural-person managers ("DAGIER (SCHAEFER)" → "DAGIER", "SCHAEFER"). */
export function registryPeople(r: Pick<RechercheResult, "dirigeants">) {
  const out = new Set<string>();
  for (const d of r.dirigeants ?? []) {
    if (d.type_dirigeant && d.type_dirigeant !== "personne physique") continue;
    for (const part of (d.nom ?? "").split(/[()]/)) {
      const surname = part.trim();
      if (surname.length >= 3) out.add(surname);
    }
  }
  return [...out].slice(0, 4);
}

export const rechercheEntreprises: DiscoveryProvider = {
  key: "recherche_entreprises",
  async discover(sector, cursor) {
    const dep = DEPARTMENTS[cursor.dep % DEPARTMENTS.length]!;
    const url = new URL("https://recherche-entreprises.api.gouv.fr/search");
    url.searchParams.set("activite_principale", SECTOR_NAF[sector].join(","));
    url.searchParams.set("etat_administratif", "A");
    url.searchParams.set("categorie_entreprise", "PME");
    url.searchParams.set("departement", dep);
    url.searchParams.set("per_page", String(PER_PAGE));
    url.searchParams.set("page", String(cursor.page));
    const res = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "ReffoBot/1.0 (+https://reffo.fr)" },
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 429) throw new ProviderStopError("recherche_entreprises: 429");
    if (!res.ok) throw new Error(`recherche_entreprises: HTTP ${res.status}`);
    const json = (await res.json()) as { results?: RechercheResult[]; total_pages?: number };
    const results = json.results ?? [];
    const lastPage = Math.min(json.total_pages ?? 0, MAX_PAGES_PER_DEPARTMENT);
    const next =
      results.length === 0 || cursor.page >= lastPage
        ? { dep: (cursor.dep + 1) % DEPARTMENTS.length, page: 1 }
        : { dep: cursor.dep, page: cursor.page + 1 };

    const companies: DiscoveredCompany[] = [];
    for (const r of results) {
      const siren = normalizeSiren(r.siren);
      if (!siren || acceptRegistryCompany(r, sector)) continue;
      const names = [r.nom_raison_sociale, r.sigle, r.siege?.nom_commercial, ...(r.siege?.liste_enseignes ?? [])]
        .filter((n): n is string => Boolean(n && n.trim()))
        .map((n) => n.trim());
      companies.push({
        siren,
        name: r.nom_raison_sociale ?? r.nom_complet,
        names: [...new Set(names.length ? names : [r.nom_complet])],
        people: registryPeople(r),
        nafCode: r.activite_principale ?? SECTOR_NAF[sector][0]!,
        sector,
        sizeBracket: r.tranche_effectif_salarie ?? r.siege?.tranche_effectif_salarie ?? null,
        establishments: r.nombre_etablissements_ouverts,
        address: r.siege?.adresse ?? null,
        postalCode: r.siege?.code_postal ?? null,
        city: r.siege?.libelle_commune ?? null,
        sourceUrl: `https://annuaire-entreprises.data.gouv.fr/entreprise/${siren}`,
        provider: "recherche_entreprises",
      });
    }
    return { companies, next };
  },
};

export const sizeLabel = (bracket: string | null) => SIZE_LABEL[bracket ?? "NN"] ?? "effectif non renseigné";

// ---------------------------------------------------------------------------
// ORIAS: no public API; bulk reuse is subject to the registry's conditions.
// ---------------------------------------------------------------------------
export const orias: DiscoveryProvider = {
  key: "orias",
  async discover() {
    throw new ProviderStopError(
      "ORIAS : aucune API publique de réutilisation n'est disponible. Le fournisseur reste désactivé tant que ses conditions n'ont pas été validées.",
    );
  },
};

// ---------------------------------------------------------------------------
// Brave Search: website lookup only, behind a flag, an explicit authorization and budgets.
// ---------------------------------------------------------------------------
const DIRECTORY_HOSTS =
  /(pagesjaunes|societe\.com|pappers|infogreffe|verif\.com|manageo|linkedin|facebook|instagram|twitter|x\.com|youtube|orias|annuaire|kompass|mappy|google|wikipedia|indeed|welcometothejungle|meilleurtaux|lesechos|figaro|trustpilot|avis-verifies|solocal|118000|118712)/;

export function braveFinder(settings: ProspectingSettings): WebsiteFinder {
  return {
    key: "brave",
    async findWebsite(company, campaignId) {
      const e = env();
      const budget = await consumeApi(
        "brave",
        {
          day: Math.min(settings.braveDailyLimit, e.BRAVE_DAILY_REQUEST_LIMIT),
          month: Math.min(settings.braveMonthlyLimit, e.BRAVE_MONTHLY_REQUEST_LIMIT),
          campaign: Math.min(settings.braveCampaignLimit, e.BRAVE_CAMPAIGN_REQUEST_LIMIT),
        },
        campaignId,
      );
      if (budget !== "ok") throw new ProviderStopError(`brave: ${budget}`);
      const url = new URL("https://api.search.brave.com/res/v1/web/search");
      url.searchParams.set("q", `${company.name} ${company.city ?? ""} courtier`.trim());
      url.searchParams.set("country", "FR");
      url.searchParams.set("search_lang", "fr");
      url.searchParams.set("count", "5");
      const res = await fetch(url, {
        headers: { Accept: "application/json", "X-Subscription-Token": e.BRAVE_API_KEY ?? "" },
        signal: AbortSignal.timeout(10_000),
      });
      if (res.status === 402) {
        // Free credits exhausted: stop until the next UTC month, never retry.
        const now = new Date();
        await blockApi("brave", new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)), "HTTP 402");
        await suspendAgent("Brave : crédits gratuits épuisés (HTTP 402). Recherche web suspendue jusqu'au mois prochain.");
        throw new ProviderStopError("brave: 402");
      }
      if (res.status === 429) {
        await blockApi("brave", new Date(Date.now() + 3_600_000), "HTTP 429");
        throw new ProviderStopError("brave: 429");
      }
      if (!res.ok) throw new ProviderStopError(`brave: HTTP ${res.status}`);
      const json = (await res.json()) as { web?: { results?: { url: string }[] } };
      return (json.web?.results ?? [])
        .map((r) => r.url)
        .filter((u) => /^https?:\/\//.test(u) && !DIRECTORY_HOSTS.test(normalizeDomain(u)));
    },
  };
}

/** A provider runs only when enabled, authorized for this use and configured. */
export function providerUsable(settings: ProspectingSettings, key: "recherche_entreprises" | "brave" | "orias") {
  const p = settings.providers[key];
  if (!p?.enabled || !p.authorized) return false;
  if (key === "brave") return env().BRAVE_ENABLED && Boolean(env().BRAVE_API_KEY);
  if (key === "orias") return false;
  return true;
}
