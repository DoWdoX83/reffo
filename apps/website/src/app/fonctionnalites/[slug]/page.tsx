import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckList, CtaBand, FaqSection, PageHero, SignUpButtons } from "@/components/blocks";
import { FeatureCard, GuideCard } from "@/components/cards";
import { JsonLd } from "@/components/json-ld";
import { Container, Section, SectionHeading } from "@/components/layout";
import { FeatureVisual } from "@/components/mockups";
import { featureBySlug, features } from "@/content/features";
import { guides } from "@/content/guides";
import { breadcrumbLd, faqLd, pageMetadata, softwareLd } from "@/lib/seo";

export const dynamicParams = false;

export function generateStaticParams() {
  return features.map((feature) => ({ slug: feature.slug }));
}

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const feature = featureBySlug((await params).slug);
  if (!feature) return {};
  return pageMetadata({
    title: feature.metaTitle,
    description: feature.metaDescription,
    path: `/fonctionnalites/${feature.slug}`,
    keywords: feature.keywords,
  });
}

export default async function FeaturePage({ params }: Props) {
  const feature = featureBySlug((await params).slug);
  if (!feature) notFound();

  const path = `/fonctionnalites/${feature.slug}`;
  const crumbs = [
    { name: "Fonctionnalités", path: "/fonctionnalites" },
    { name: feature.name, path },
  ];
  const others = features.filter((f) => f.slug !== feature.slug).slice(0, 3);
  const relatedGuides = guides.filter((g) => g.related.features.includes(feature.slug)).slice(0, 3);

  return (
    <>
      <JsonLd data={[breadcrumbLd(crumbs), faqLd(feature.faqs), softwareLd]} />
      <PageHero
        crumbs={crumbs}
        eyebrow={feature.name}
        title={feature.title}
        description={feature.intro}
      >
        <SignUpButtons secondary={{ href: "/tarifs", label: "Voir les tarifs" }} />
      </PageHero>

      <Section className="pt-0 sm:pt-0">
        <Container>
          <div className="border-border bg-surface rounded-[1.5rem] border p-4 sm:p-10">
            <div className="mx-auto max-w-3xl">
              <FeatureVisual kind={feature.mockup} />
            </div>
          </div>
        </Container>
      </Section>

      <Section className="pt-0 sm:pt-0">
        <Container className="grid grid-cols-1 gap-x-16 gap-y-14 lg:grid-cols-2">
          {feature.sections.map((section) => (
            <article key={section.title} className="flex flex-col gap-4">
              <h2 className="text-fg text-2xl font-bold tracking-[-0.02em] text-balance">
                {section.title}
              </h2>
              <p className="text-fg-muted text-lg leading-relaxed">{section.body}</p>
              {section.points && <CheckList items={section.points} />}
            </article>
          ))}
        </Container>
      </Section>

      <FaqSection
        faqs={feature.faqs}
        title={`Questions fréquentes : ${feature.name.toLowerCase()}`}
      />

      {relatedGuides.length > 0 && (
        <Section className="pt-0 sm:pt-0">
          <Container className="flex flex-col gap-10">
            <SectionHeading align="left" eyebrow="Pour aller plus loin" title="Guides associés" />
            <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
              {relatedGuides.map((guide) => (
                <GuideCard key={guide.slug} guide={guide} />
              ))}
            </div>
          </Container>
        </Section>
      )}

      <Section className="pt-0 sm:pt-0">
        <Container className="flex flex-col gap-10">
          <SectionHeading
            align="left"
            eyebrow="Découvrir aussi"
            title="Les autres fonctionnalités"
          />
          <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
            {others.map((other) => (
              <FeatureCard key={other.slug} feature={other} />
            ))}
          </div>
        </Container>
      </Section>

      <CtaBand />
    </>
  );
}
