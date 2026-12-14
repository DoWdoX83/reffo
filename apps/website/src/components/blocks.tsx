import { Button } from "@reffo/ui";
import { ArrowRight, Check, ChevronDown, ChevronRight } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { type Crumb, type Faq } from "@/lib/seo";
import { links, site } from "@/lib/site";
import { Container, Section, SectionHeading } from "./layout";

export function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const all = [{ name: "Accueil", path: "/" }, ...crumbs];
  return (
    <nav aria-label="Fil d'Ariane" className="text-fg-muted text-sm">
      <ol className="flex flex-wrap items-center gap-1.5">
        {all.map((crumb, index) => (
          <li key={crumb.path} className="flex items-center gap-1.5">
            {index > 0 && <ChevronRight className="text-fg-subtle size-3.5" aria-hidden="true" />}
            {index === all.length - 1 ? (
              <span aria-current="page" className="text-fg font-medium">
                {crumb.name}
              </span>
            ) : (
              <Link href={crumb.path} className="hover:text-fg">
                {crumb.name}
              </Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/** FAQ as native disclosure widgets: crawlable, accessible, no JavaScript. */
export function FaqList({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="divide-border border-border bg-surface shadow-card rounded-card divide-y border">
      {faqs.map((faq) => (
        <details key={faq.question} className="group px-5 sm:px-6">
          <summary className="text-fg flex list-none items-center justify-between gap-4 py-5 font-semibold [&::-webkit-details-marker]:hidden">
            <h3 className="text-base">{faq.question}</h3>
            <ChevronDown
              className="text-fg-subtle size-5 shrink-0 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <p className="text-fg-muted -mt-1 pb-5 leading-relaxed">{faq.answer}</p>
        </details>
      ))}
    </div>
  );
}

export function FaqSection({
  faqs,
  title = "Questions fréquentes",
}: {
  faqs: Faq[];
  title?: string;
}) {
  return (
    <Section>
      <Container className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_1.6fr]">
        <SectionHeading align="left" eyebrow="FAQ" title={title} />
        <FaqList faqs={faqs} />
      </Container>
    </Section>
  );
}

export function CheckList({ items, className }: { items: ReactNode[]; className?: string }) {
  return (
    <ul className={className ?? "flex flex-col gap-3"}>
      {items.map((item, index) => (
        <li key={index} className="text-fg flex items-start gap-3">
          <span className="bg-primary-soft text-primary-fg-soft mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full">
            <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
          </span>
          <span className="leading-relaxed">{item}</span>
        </li>
      ))}
    </ul>
  );
}

export function CtaBand({
  title = "Structurez votre réseau d'apporteurs dès aujourd'hui",
  description = `Apporteurs et membres illimités pour ${site.price.monthly} € HT par mois. Sans engagement.`,
}: {
  title?: string;
  description?: string;
}) {
  return (
    <Section className="pt-0 sm:pt-0">
      <Container>
        <div className="bg-fg relative overflow-hidden rounded-[1.5rem] px-6 py-14 text-center sm:px-12 sm:py-20">
          <div
            aria-hidden="true"
            className="bg-brand/30 absolute -top-24 -right-24 size-72 rounded-full blur-3xl"
          />
          <div
            aria-hidden="true"
            className="bg-brand/20 absolute -bottom-32 -left-24 size-72 rounded-full blur-3xl"
          />
          <div className="relative mx-auto flex max-w-2xl flex-col items-center gap-5">
            <h2 className="text-fg-inverse text-3xl font-bold tracking-[-0.03em] text-balance sm:text-4xl">
              {title}
            </h2>
            <p className="text-lg text-white/75">{description}</p>
            <div className="mt-2 flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <a href={links.signUp}>
                  Créer mon compte
                  <ArrowRight aria-hidden="true" />
                </a>
              </Button>
              <Button
                asChild
                size="lg"
                variant="ghost"
                className="text-fg-inverse hover:bg-white/10"
              >
                <Link href="/fonctionnalites">Découvrir les fonctionnalités</Link>
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}

export function PageHero({
  crumbs,
  eyebrow,
  title,
  description,
  children,
}: {
  crumbs: Crumb[];
  eyebrow?: ReactNode;
  title: ReactNode;
  description: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="relative overflow-hidden">
      <HeroGlow />
      <Container className="relative flex flex-col gap-8 pt-10 pb-12 sm:pt-14 sm:pb-16">
        <Breadcrumbs crumbs={crumbs} />
        <SectionHeading
          as="h1"
          align="left"
          eyebrow={eyebrow}
          title={title}
          description={description}
        />
        {children}
      </Container>
    </div>
  );
}

export function HeroGlow() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-0">
      <div className="bg-brand/10 absolute -top-40 left-1/2 h-96 w-[48rem] -translate-x-1/2 rounded-full blur-3xl" />
      <div className="absolute inset-0 bg-[radial-gradient(var(--color-border)_1px,transparent_1px)] [mask-image:linear-gradient(to_bottom,black,transparent_70%)] bg-[size:22px_22px] opacity-70" />
    </div>
  );
}

export function SignUpButtons({ secondary }: { secondary?: { href: string; label: string } }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <Button asChild size="lg">
        <a href={links.signUp}>
          Créer mon compte
          <ArrowRight aria-hidden="true" />
        </a>
      </Button>
      {secondary && (
        <Button asChild size="lg" variant="secondary">
          <Link href={secondary.href}>{secondary.label}</Link>
        </Button>
      )}
    </div>
  );
}
