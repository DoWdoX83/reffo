import type { Metadata } from "next";
import { absoluteUrl, site } from "./site";

type PageSeo = {
  title: string;
  description: string;
  path: string;
  /** Use the title as-is, without the " · reffo." suffix (home page). */
  absoluteTitle?: boolean;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  keywords?: string[];
};

export function pageMetadata({
  title,
  description,
  path,
  absoluteTitle,
  type = "website",
  publishedTime,
  modifiedTime,
  keywords,
}: PageSeo): Metadata {
  const url = absoluteUrl(path);
  const fullTitle = absoluteTitle ? title : `${title} · Reffo`;
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    keywords,
    alternates: { canonical: url, languages: { "fr-FR": url, "x-default": url } },
    openGraph: {
      type,
      url,
      title: fullTitle,
      description,
      siteName: site.name,
      locale: site.locale,
      ...(type === "article" ? { publishedTime, modifiedTime } : {}),
    },
    twitter: { card: "summary_large_image", title: fullTitle, description },
  };
}

// ---------------------------------------------------------------------------
// Structured data (schema.org JSON-LD)
// ---------------------------------------------------------------------------
const organizationId = `${site.url}/#organization`;

export const organizationLd = {
  "@type": "Organization",
  "@id": organizationId,
  name: site.legalName,
  alternateName: site.name,
  url: site.url,
  logo: absoluteUrl("/icon.svg"),
  description: site.description,
  areaServed: "FR",
};

export const websiteLd = {
  "@type": "WebSite",
  "@id": `${site.url}/#website`,
  url: site.url,
  name: site.name,
  inLanguage: "fr-FR",
  publisher: { "@id": organizationId },
};

export const softwareLd = {
  "@type": "SoftwareApplication",
  "@id": `${site.url}/#software`,
  name: site.name,
  applicationCategory: "BusinessApplication",
  applicationSubCategory: "Gestion des apporteurs d'affaires",
  operatingSystem: "Web, iOS, Android (navigateur)",
  inLanguage: "fr-FR",
  url: site.url,
  description: site.description,
  publisher: { "@id": organizationId },
  offers: [
    {
      "@type": "Offer",
      name: "Abonnement mensuel",
      price: site.price.monthly,
      priceCurrency: site.price.currency,
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: site.price.monthly,
        priceCurrency: site.price.currency,
        unitCode: "MON",
        valueAddedTaxIncluded: false,
      },
      url: absoluteUrl("/tarifs"),
    },
    {
      "@type": "Offer",
      name: "Abonnement annuel",
      price: site.price.yearly,
      priceCurrency: site.price.currency,
      priceSpecification: {
        "@type": "UnitPriceSpecification",
        price: site.price.yearly,
        priceCurrency: site.price.currency,
        unitCode: "ANN",
        valueAddedTaxIncluded: false,
      },
      url: absoluteUrl("/tarifs"),
    },
  ],
  featureList: [
    "Suivi des affaires apportées",
    "Calcul automatique des commissions (pourcentage, fixe, paliers)",
    "Contrat d'apporteur d'affaires signé en ligne",
    "Paiement mensuel des commissions",
    "Espace apporteur mobile",
    "Statistiques et taux de conversion",
    "Notifications en temps réel",
  ],
};

export type Crumb = { name: string; path: string };

export function breadcrumbLd(crumbs: Crumb[]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [{ name: "Accueil", path: "/" }, ...crumbs].map((crumb, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: crumb.name,
      item: absoluteUrl(crumb.path),
    })),
  };
}

export type Faq = { question: string; answer: string };

export function faqLd(faqs: Faq[]) {
  return {
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}

export function articleLd({
  title,
  description,
  path,
  publishedAt,
  updatedAt,
}: {
  title: string;
  description: string;
  path: string;
  publishedAt: string;
  updatedAt: string;
}) {
  return {
    "@type": "Article",
    headline: title,
    description,
    inLanguage: "fr-FR",
    mainEntityOfPage: absoluteUrl(path),
    datePublished: publishedAt,
    dateModified: updatedAt,
    author: { "@id": organizationId },
    publisher: { "@id": organizationId },
    image: absoluteUrl(`${path}/opengraph-image`),
  };
}
