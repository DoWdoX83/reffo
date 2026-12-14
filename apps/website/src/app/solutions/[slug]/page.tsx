import { Card } from "@reffo/ui";
import { BadgeEuro, Users, X } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckList, CtaBand, FaqSection, PageHero, SignUpButtons } from "@/components/blocks";
import { FeatureCard, SolutionCard } from "@/components/cards";
import { JsonLd } from "@/components/json-ld";
import { Container, Section, SectionHeading } from "@/components/layout";
import { Callout } from "@/components/prose";
import { features } from "@/content/features";
import { solutionBySlug, solutions } from "@/content/solutions";
import { breadcrumbLd, faqLd, pageMetadata } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return solutions.map((solution) => ({ slug: solution.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const solution = solutionBySlug((await params).slug);
  if (!solution) return {};
  return pageMetadata({
    title: solution.metaTitle,
    description: solution.metaDescription,
    path: `/solutions/${solution.slug}`,
    keywords: solution.keywords,
  });
}

export default async function SolutionPage({ params }: Props) {
  const solution = solutionBySlug((await params).slug);
  if (!solution) notFound();

  const path = `/solutions/${solution.slug}`;
  const crumbs = [
    { name: "Secteurs", path: "/solutions" },
    { name: solution.name, path },
  ];
  const others = solutions.filter((s) => s.slug !== solution.slug).slice(0, 3);
  const keyFeatures = features.filter((f) =>
    ["commissions-apporteurs", "espace-apporteur", "paiement-commissions"].includes(f.slug),
  );

  return (
    <>
      <JsonLd data={[breadcrumbLd(crumbs), faqLd(solution.faqs)]} />
      <PageHero
        crumbs={crumbs}
        eyebrow={solution.name}
        title={solution.title}
        description={solution.intro}
      >
        <SignUpButtons secondary={{ href: "/tarifs", label: "Voir les tarifs" }} />
      </PageHero>

      <Section className="pt-0 sm:pt-0">
        <Container className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <Card className="flex flex-col gap-4 p-6">
            <span className="bg-primary-soft text-primary-fg-soft flex size-11 items-center justify-center rounded-[0.8rem]">
              <Users className="size-5" aria-hidden="true" />
            </span>
            <h2 className="text-fg text-lg font-semibold">Vos apporteurs typiques</h2>
            <CheckList items={solution.referrers} />
          </Card>
          <Card className="flex flex-col gap-4 p-6">
            <span className="bg-danger-soft text-danger-fg flex size-11 items-center justify-center rounded-[0.8rem]">
              <X className="size-5" aria-hidden="true" />
            </span>
            <h2 className="text-fg text-lg font-semibold">Ce qui coince aujourd&apos;hui</h2>
            <ul className="flex flex-col gap-3">
              {solution.pains.map((pain) => (
                <li key={pain} className="text-fg-muted leading-relaxed">
                  {pain}
                </li>
              ))}
            </ul>
          </Card>
          <Card className="bg-fg flex flex-col gap-4 border-transparent p-6">
            <span className="bg-brand flex size-11 items-center justify-center rounded-[0.8rem] text-white">
              <BadgeEuro className="size-5" aria-hidden="true" />
            </span>
            <h2 className="text-fg-inverse text-lg font-semibold">{solution.example.label}</h2>
            <p className="text-brand font-semibold">{solution.example.rule}</p>
            <p className="leading-relaxed text-white/80">{solution.example.detail}</p>
          </Card>
        </Container>
      </Section>

      <Section className="pt-0 sm:pt-0">
        <Container className="grid grid-cols-1 gap-x-16 gap-y-12 lg:grid-cols-2">
          {solution.sections.map((section) => (
            <article key={section.title} className="flex flex-col gap-3">
              <h2 className="text-fg text-2xl font-bold tracking-[-0.02em] text-balance">
                {section.title}
              </h2>
              <p className="text-fg-muted text-lg leading-relaxed">{section.body}</p>
            </article>
          ))}
        </Container>
        {solution.caution && (
          <Container className="max-w-4xl">
            <Callout tone="warning" title="Point de vigilance réglementaire">
              {solution.caution}
            </Callout>
          </Container>
        )}
      </Section>

      <Section className="bg-surface border-border border-y">
        <Container className="flex flex-col gap-10">
          <SectionHeading
            align="left"
            eyebrow="Fonctionnalités clés"
            title={`Ce que Reffo apporte au secteur : ${solution.name.toLowerCase()}`}
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {keyFeatures.map((feature) => (
              <FeatureCard key={feature.slug} feature={feature} />
            ))}
          </div>
        </Container>
      </Section>

      <FaqSection faqs={solution.faqs} />

      <Section className="pt-0 sm:pt-0">
        <Container className="flex flex-col gap-10">
          <SectionHeading
            align="left"
            eyebrow="Autres secteurs"
            title="Découvrir les autres secteurs"
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {others.map((other) => (
              <SolutionCard key={other.slug} solution={other} />
            ))}
          </div>
        </Container>
      </Section>

      <CtaBand />
    </>
  );
}
