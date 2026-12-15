import { Logo } from "@reffo/ui";
import Link from "next/link";
import { features } from "@/content/features";
import { guides } from "@/content/guides";
import { solutions } from "@/content/solutions";
import { LEGAL_PATHS, legal } from "@/lib/legal";
import { links, site } from "@/lib/site";
import { Container } from "./layout";

type Column = { title: string; items: { href: string; label: string; external?: boolean }[] };

const COLUMNS: Column[] = [
  {
    title: "Produit",
    items: [
      ...features.map((f) => ({ href: `/fonctionnalites/${f.slug}`, label: f.name })),
      { href: "/tarifs", label: "Tarifs" },
    ],
  },
  {
    title: "Secteurs",
    items: solutions.map((s) => ({ href: `/solutions/${s.slug}`, label: s.name })),
  },
  {
    title: "Ressources",
    items: [
      ...guides.map((g) => ({ href: `/guides/${g.slug}`, label: g.shortTitle })),
      { href: "/outils/calculateur-commission-apporteur", label: "Calculateur de commission" },
    ],
  },
  {
    title: "Accès",
    items: [
      { href: links.signIn, label: "Espace entreprise", external: true },
      { href: links.partnerSignIn, label: "Espace apporteur", external: true },
      { href: links.signUp, label: "Créer un compte", external: true },
    ],
  },
];

const LEGAL_LINKS = [
  { href: LEGAL_PATHS.legalNotice, label: "Mentions légales" },
  { href: LEGAL_PATHS.companyTerms, label: "CGV" },
  { href: LEGAL_PATHS.partnerTerms, label: "CGU apporteurs" },
  { href: LEGAL_PATHS.privacy, label: "Confidentialité et cookies" },
  { href: LEGAL_PATHS.dataProcessing, label: "Accord de traitement des données" },
];

export function SiteFooter() {
  return (
    <footer className="border-border bg-surface border-t">
      <Container className="grid grid-cols-1 gap-10 py-14 lg:grid-cols-[1.3fr_repeat(4,1fr)]">
        <div className="flex flex-col gap-4">
          <Logo />
          <p className="text-fg-muted max-w-xs text-sm leading-relaxed">
            {site.tagline}. Recommandations, commissions, contrats et paiements au même endroit.
          </p>
        </div>
        {COLUMNS.map((column) => (
          <nav key={column.title} aria-label={column.title}>
            <p className="text-fg text-sm font-semibold">{column.title}</p>
            <ul className="mt-4 flex flex-col gap-2.5">
              {column.items.map((item) => (
                <li key={item.href}>
                  {item.external ? (
                    <a href={item.href} className="text-fg-muted hover:text-fg text-sm">
                      {item.label}
                    </a>
                  ) : (
                    <Link href={item.href} className="text-fg-muted hover:text-fg text-sm">
                      {item.label}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </Container>
      <Container className="border-border text-fg-muted flex flex-col gap-3 border-t py-6 text-xs lg:flex-row lg:items-center lg:justify-between">
        <p>
          © {new Date().getFullYear()} Reffo, une marque de {legal.company}. Tous droits réservés.
        </p>
        <nav aria-label="Informations légales">
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {LEGAL_LINKS.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-fg">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </Container>
    </footer>
  );
}
