import "server-only";
import { load } from "cheerio";
import {
  EXCLUDED_LOCAL_PARTS,
  FREE_MAIL_DOMAINS,
  LINK_HINT,
  ROLE_LOCAL_PARTS,
  SIGNAL_PATTERNS,
  type SignalKey,
  fold,
} from "./config";
import { domainCandidates, domainCarriesName, normalizeDomain, normalizeEmail } from "./normalize";
import { type DiscoveredCompany, ProviderStopError, type WebsiteFinder } from "./providers";
import { hasAddress, hasMx, loadRobots, resolves, robotsAllows, safeFetch } from "./safe-fetch";

export type Evidence = { id: string; url: string; signal: SignalKey; excerpt: string };
export type FoundEmail = { email: string; kind: "role" | "named"; sourceUrl: string; domainMatch: boolean };

export type Enrichment = {
  websiteUrl: string | null;
  domain: string | null;
  pages: string[];
  description: string | null;
  oriasNumber: string | null;
  evidence: Evidence[];
  emails: FoundEmail[];
  mxVerified: boolean;
  /** How the site was tied to the company: SIREN printed on it, or head-office postcode on a domain carrying its name. */
  verifiedBy: "siren" | "address" | null;
  outcome: "ok" | "no_website" | "blocked";
  reason: string | null;
};

type Page = { url: string; text: string; folded: string; title: string; description: string; links: string[]; mailtos: string[] };

const MAX_EXTRA_PAGES = 3;
const MAX_SITE_VISITS = 6;
const DNS_BATCH = 30;
const LEGAL_LINK = /mentions|legal|cgu|conditions-generales|informations-legales/i;
const CONTACT_LINK = /contact/i;
const MAX_EVIDENCE = 14;
const ANTI_BOT = /cf-chl|captcha|just a moment|attention required|access denied|ddos protection|are you a robot/i;

/** Parses untrusted HTML into plain data (scripts, styles and hidden content dropped). */
export function parsePage(url: string, html: string): Page {
  const $ = load(html);
  const links: string[] = [];
  const mailtos: string[] = [];
  $('script[type="application/ld+json"]').each((_, el) => {
    for (const m of $(el).text().matchAll(/"email"\s*:\s*"(?:mailto:)?([^"\s<>]+@[^"\s<>]+)"/gi)) mailtos.push(m[1]!);
  });
  $("script, style, noscript, svg, iframe, template, [hidden], [aria-hidden=true]").remove();
  $("a[href]").each((_, el) => {
    const href = ($(el).attr("href") ?? "").trim();
    if (/^mailto:/i.test(href)) {
      mailtos.push(decodeURIComponent(href.replace(/^mailto:/i, "").split("?")[0] ?? ""));
      return;
    }
    try {
      const abs = new URL(href, url);
      if (abs.protocol.startsWith("http")) links.push(abs.toString().split("#")[0]!);
    } catch {
      // Malformed links are ignored.
    }
  });
  const text = $("body").text().replace(/\s+/g, " ").trim();
  return {
    url,
    text,
    folded: fold(text),
    title: $("title").first().text().trim().slice(0, 200),
    description: ($('meta[name="description"]').attr("content") ?? "").trim().slice(0, 300),
    links: [...new Set(links)],
    mailtos,
  };
}

/** SIREN printed on the page (spaces, dots and SIRET forms accepted). */
export function pageMentionsSiren(text: string, siren: string) {
  return text.replace(/[\s.\u00a0-]/g, "").includes(siren);
}

/** Sentences matching each signal, kept as short verbatim excerpts. */
export function extractEvidence(page: Pick<Page, "url" | "text">, startId = 1): Evidence[] {
  const out: Evidence[] = [];
  const perSignal = new Map<SignalKey, number>();
  const sentences = page.text.split(/(?<=[.!?])\s+|\s{2,}|\s[•|·]\s/);
  for (const sentence of sentences) {
    const trimmed = sentence.trim();
    if (trimmed.length < 15) continue;
    const folded = fold(trimmed);
    for (const signal of Object.keys(SIGNAL_PATTERNS) as SignalKey[]) {
      if ((perSignal.get(signal) ?? 0) >= 3) continue;
      if (!SIGNAL_PATTERNS[signal].test(folded)) continue;
      perSignal.set(signal, (perSignal.get(signal) ?? 0) + 1);
      out.push({
        id: `E${startId + out.length}`,
        url: page.url,
        signal,
        excerpt: trimmed.length > 280 ? `${trimmed.slice(0, 277)}…` : trimmed,
      });
    }
  }
  return out;
}

/** Published addresses only: visible text, mailto links and the site's structured data. Obfuscated ones are left alone. */
export function extractEmails(page: Pick<Page, "url" | "text" | "mailtos">, siteDomain: string): FoundEmail[] {
  const found = new Map<string, FoundEmail>();
  const candidates = [
    ...page.mailtos,
    ...(page.text.match(/[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}/gi) ?? []),
  ];
  for (const raw of candidates) {
    const email = normalizeEmail(raw);
    if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,24}$/.test(email)) continue;
    const [local = "", domain = ""] = email.split("@");
    if (EXCLUDED_LOCAL_PARTS.test(local)) continue;
    if (/\.(png|jpe?g|gif|webp|svg)$/.test(domain)) continue;
    const domainMatch = domain === siteDomain || domain.endsWith(`.${siteDomain}`);
    if (!domainMatch && !FREE_MAIL_DOMAINS.has(domain)) continue;
    if (!found.has(email)) {
      found.set(email, {
        email,
        kind: ROLE_LOCAL_PARTS.test(local) ? "role" : "named",
        sourceUrl: page.url,
        domainMatch,
      });
    }
  }
  return [...found.values()];
}

/** Best address: company domain first, role addresses before personal ones. */
export function pickEmail(emails: FoundEmail[]): FoundEmail | null {
  const rank = (e: FoundEmail) => (e.domainMatch ? 0 : 2) + (e.kind === "role" ? 0 : 1);
  return [...emails].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

class SiteSession {
  private robots: Awaited<ReturnType<typeof loadRobots>> | null = null;
  constructor(readonly origin: string) {}

  async get(url: string): Promise<Page | "blocked" | null> {
    this.robots ??= await loadRobots(this.origin);
    if (this.robots === "forbidden") return "blocked";
    const path = new URL(url).pathname || "/";
    if (!robotsAllows(this.robots, path)) return null;
    try {
      const res = await safeFetch(url);
      if (res.status === 403 || res.status === 429 || res.status === 503) return "blocked";
      if (res.status !== 200) return null;
      if (ANTI_BOT.test(res.body.slice(0, 5000))) return "blocked";
      return parsePage(res.url, res.body);
    } catch {
      return null;
    }
  }
}

async function homepage(domain: string) {
  for (const host of [domain, `www.${domain}`]) {
    if (!(await resolves(host))) continue;
    const session = new SiteSession(`https://${host}`);
    const page = await session.get(`https://${host}/`);
    if (page) return { session, page };
  }
  return null;
}

/** Keeps the candidates that exist in DNS, in their original order (lookups run in batches). */
async function existingDomains(domains: string[], deadline: number) {
  const out: string[] = [];
  for (let i = 0; i < domains.length && Date.now() < deadline; i += DNS_BATCH) {
    const batch = domains.slice(i, i + DNS_BATCH);
    const found = await Promise.all(batch.map(async (d) => ((await hasAddress(d)) || (await hasAddress(`www.${d}`)) ? d : null)));
    out.push(...found.filter((d): d is string => d !== null));
  }
  return out;
}

/** Head-office postcode printed on the site, as a whole number. */
export function pageMentionsPostcode(text: string, postcode: string) {
  return new RegExp(`(^|\\D)${postcode}(\\D|$)`).test(text);
}

/**
 * Finds the company's website (search provider results first, then domains derived from its
 * registry data, kept only if they exist in DNS) and accepts it only if the site proves its
 * identity: SIREN printed on it, or head-office postcode on a domain carrying the company name.
 */
export async function enrichCompany(
  company: DiscoveredCompany,
  finder: WebsiteFinder | null,
  campaignId: string | null,
  deadline: number,
): Promise<Enrichment> {
  const empty: Enrichment = {
    websiteUrl: null, domain: null, pages: [], description: null, oriasNumber: null,
    evidence: [], emails: [], mxVerified: false, verifiedBy: null, outcome: "no_website", reason: "site introuvable",
  };

  let searched: string[] = [];
  if (finder) {
    try {
      searched = (await finder.findWebsite(company, campaignId)).map(normalizeDomain).filter(Boolean);
    } catch (error) {
      if (!(error instanceof ProviderStopError)) throw error;
    }
  }
  const guessed = domainCandidates({ names: company.names, people: company.people, city: company.city, sector: company.sector });
  const domains = [...new Set([...searched, ...(await existingDomains(guessed, deadline))])];

  let visits = 0;
  let searchedBlocked = false;
  for (const domain of domains) {
    if (Date.now() > deadline) return { ...empty, reason: "temps écoulé" };
    if (visits >= MAX_SITE_VISITS) break;
    visits += 1;
    const home = await homepage(domain);
    if (!home) continue;
    if (home.page === "blocked") {
      searchedBlocked ||= searched.includes(domain);
      continue;
    }

    const homePage = home.page;
    const siteDomain = normalizeDomain(homePage.url);
    const origin = `https://${new URL(homePage.url).host}`;
    const sameSite = homePage.links.filter((l) => normalizeDomain(l) === siteDomain);
    const pages: Page[] = [homePage];
    const visit = async (url: string) => {
      if (Date.now() > deadline || pages.some((p) => p.url === url)) return null;
      const page = await home.session.get(url);
      if (!page || page === "blocked") return null;
      pages.push(page);
      return page;
    };

    let verifiedBy: Enrichment["verifiedBy"] = pageMentionsSiren(homePage.text, company.siren) ? "siren" : null;
    const legalLinks = sameSite.filter((l) => LEGAL_LINK.test(new URL(l).pathname)).slice(0, 2);
    for (const url of legalLinks.length ? legalLinks : [`${origin}/mentions-legales`]) {
      if (verifiedBy) break;
      const page = await visit(url);
      if (page && pageMentionsSiren(page.text, company.siren)) verifiedBy = "siren";
    }
    if (
      !verifiedBy &&
      company.postalCode &&
      domainCarriesName(siteDomain, company.names, company.people) &&
      pages.some((p) => pageMentionsPostcode(p.text, company.postalCode!))
    ) {
      verifiedBy = "address";
    }
    if (!verifiedBy) continue;

    const extra = sameSite
      .filter((l) => LINK_HINT.test(fold(new URL(l).pathname)))
      .filter((l) => !pages.some((p) => p.url === l))
      .slice(0, MAX_EXTRA_PAGES);
    for (const link of extra) await visit(link);
    const hasEmail = pages.some((p) => extractEmails(p, siteDomain).length > 0);
    if (!hasEmail && !sameSite.some((l) => CONTACT_LINK.test(new URL(l).pathname))) await visit(`${origin}/contact`);

    const evidence: Evidence[] = [];
    for (const page of pages) {
      evidence.push(...extractEvidence(page, evidence.length + 1));
      if (evidence.length >= MAX_EVIDENCE) break;
    }
    const emails = pages.flatMap((p) => extractEmails(p, siteDomain));
    const unique = [...new Map(emails.map((e) => [e.email, e])).values()];
    const best = pickEmail(unique);
    const orias = /orias[^0-9]{0,40}(\d{2}\s?\d{3}\s?\d{3})/.exec(pages.map((p) => p.folded).join(" "));
    return {
      websiteUrl: origin,
      domain: siteDomain,
      pages: pages.map((p) => p.url),
      description: homePage.description || homePage.title || null,
      oriasNumber: orias?.[1]?.replace(/\s/g, "") ?? null,
      evidence: evidence.slice(0, MAX_EVIDENCE),
      emails: unique,
      mxVerified: best ? await hasMx(best.email.split("@")[1]!) : false,
      verifiedBy,
      outcome: "ok",
      reason: null,
    };
  }
  if (searchedBlocked) return { ...empty, outcome: "blocked", reason: "site protégé ou robots.txt" };
  return empty;
}
