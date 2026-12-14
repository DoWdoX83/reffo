import { Button } from "@reffo/ui";
import { ArrowRight, Calculator, Clock } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Breadcrumbs, CtaBand, FaqList, HeroGlow } from "@/components/blocks";
import { FeatureCard, GuideCard } from "@/components/cards";
import { JsonLd } from "@/components/json-ld";
import { Container, Section, SectionHeading } from "@/components/layout";
import { features } from "@/content/features";
import { guideBySlug, guides } from "@/content/guides";
import { articleLd, breadcrumbLd, faqLd, pageMetadata } from "@/lib/seo";
import { links } from "@/lib/site";

export const dynamicParams = false;

export function generateStaticParams() {
  return guides.map((guide) => ({ slug: guide.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const guide = guideBySlug((await params).slug);
  if (!guide) return {};
  return pageMetadata({
    title: guide.metaTitle,
    description: guide.description,
    path: `/guides/${guide.slug}`,
    keywords: guide.keywords,
    type: "article",
    publishedTime: guide.publishedAt,
    modifiedTime: guide.updatedAt,
  });
}

const dateFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: "UTC" });

export default async function GuidePage({ params }: Props) {
  const guide = guideBySlug((await params).slug);
  if (!guide) notFound();

  const path = `/guides/${guide.slug}`;
  const crumbs = [
    { name: "Guides", path: "/guides" },
    { name: guide.shortTitle, path },
  ];
  const relatedFeatures = features.filter((f) => guide.related.features.includes(f.slug));
  const relatedGuides = guides.filter((g) => guide.related.guides.includes(g.slug));
  const { Body } = guide;

  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd(crumbs),
          articleLd({
            title: guide.title,
            description: guide.description,
            path,
            publishedAt: guide.publishedAt,
            updatedAt: guide.updatedAt,
          }),
          faqLd(guide.faqs),
        ]}
      />

      <div className="relative overflow-hidden">
        <HeroGlow />
        <Container className="relative flex max-w-4xl flex-col gap-6 pt-10 pb-10 sm:pt-14">
          <Breadcrumbs crumbs={crumbs} />
          <h1 className="text-fg text-4xl font-bold tracking-[-0.03em] text-balance sm:text-5xl">
            {guide.title}
          </h1>
          <p className="text-fg-muted text-lg leading-relaxed text-pretty">{guide.description}</p>
          <p className="text-fg-muted flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span>
              Mis à jour le{" "}
              <time dateTime={guide.updatedAt}>{dateFormat.format(new Date(guide.updatedAt))}</time>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-3.5" aria-hidden="true" />
              {guide.readingMinutes} min de lecture
            </span>
            <span>Par l&apos;équipe Reffo</span>
          </p>
        </Container>
      </div>

      <Container className="grid grid-cols-1 gap-12 pb-16 lg:grid-cols-[minmax(0,1fr)_17rem]">
        <article className="prose-reffo mx-auto w-full max-w-3xl lg:mx-0">
          <Body />

          <h2 id="faq">Questions fréquentes</h2>
          <div className="not-prose mt-6">
            <FaqList faqs={guide.faqs} />
          </div>

          <p className="text-fg-muted mt-10 text-sm">
            Ce guide fournit des informations générales et ne constitue pas un conseil juridique,
            fiscal ou comptable. Faites valider votre situation par un professionnel.
          </p>
        </article>

        <aside className="hidden lg:block">
          <div className="sticky top-24 flex flex-col gap-6">
            <nav aria-label="Sommaire" className="flex flex-col gap-3">
              <p className="text-fg text-sm font-semibold">Sommaire</p>
              <ol className="border-border flex flex-col gap-2 border-l text-sm">
                {[...guide.toc, { id: "faq", title: "Questions fréquentes" }].map((item) => (
                  <li key={item.id}>
                    <a
                      href={`#${item.id}`}
                      className="text-fg-muted hover:text-fg hover:border-brand -ml-px block border-l border-transparent pl-4"
                    >
                      {item.title}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
            <div className="rounded-card border-border bg-surface shadow-card flex flex-col gap-3 border p-5">
              <p className="text-fg font-semibold">Gérez vos apporteurs avec Reffo</p>
              <p className="text-fg-muted text-sm leading-relaxed">
                Suivi des affaires, commissions calculées automatiquement, contrats et paiements.
              </p>
              <Button asChild block>
                <a href={links.signUp}>
                  Créer mon compte
                  <ArrowRight aria-hidden="true" />
                </a>
              </Button>
              <Button asChild variant="ghost" block>
                <Link href="/outils/calculateur-commission-apporteur">
                  <Calculator aria-hidden="true" />
                  Calculateur de commission
                </Link>
              </Button>
            </div>
          </div>
        </aside>
      </Container>

      <Section className="bg-surface border-border border-y">
        <Container className="flex flex-col gap-10">
          <SectionHeading align="left" eyebrow="Pour aller plus loin" title="À lire aussi" />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-4">
            {relatedGuides.map((g) => (
              <GuideCard key={g.slug} guide={g} />
            ))}
            {relatedFeatures.map((f) => (
              <FeatureCard key={f.slug} feature={f} />
            ))}
          </div>
        </Container>
      </Section>

      <div className="pt-16 sm:pt-24">
        <CtaBand />
      </div>
    </>
  );
}
