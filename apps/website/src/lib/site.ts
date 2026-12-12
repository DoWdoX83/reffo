const trim = (url: string) => url.replace(/\/$/, "");

export const site = {
  name: "Reffo",
  legalName: "Reffo",
  url: trim(process.env.NEXT_PUBLIC_WEBSITE_URL || "http://localhost:3000"),
  companyAppUrl: trim(process.env.NEXT_PUBLIC_COMPANY_APP_URL || "http://localhost:3001"),
  partnerAppUrl: trim(process.env.NEXT_PUBLIC_PARTNER_APP_URL || "http://localhost:3002"),
  /** Only production may be indexed: previews and staging stay out of search results. */
  indexable: process.env.REFFO_ENV === "production",
  tagline: "Le logiciel de gestion des apporteurs d'affaires",
  description:
    "Reffo centralise vos apporteurs d'affaires : recommandations, suivi des affaires, calcul automatique des commissions, contrats signés en ligne et paiements. 49 € HT/mois, apporteurs illimités.",
  price: { monthly: 49, yearly: 490, currency: "EUR" },
  locale: "fr_FR",
} as const;

export const links = {
  signUp: `${site.companyAppUrl}/sign-up`,
  signIn: `${site.companyAppUrl}/sign-in`,
  partnerSignIn: `${site.partnerAppUrl}/sign-in`,
};

export const absoluteUrl = (path = "/") => `${site.url}${path === "/" ? "" : path}`;

/** Last substantive content update, used by the sitemap and articles. */
export const CONTENT_UPDATED_AT = "2026-12-12";
