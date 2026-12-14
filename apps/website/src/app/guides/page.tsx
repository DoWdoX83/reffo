import { CtaBand, PageHero } from "@/components/blocks";
import { GuideCard } from "@/components/cards";
import { JsonLd } from "@/components/json-ld";
import { Container, Section } from "@/components/layout";
import { guides } from "@/content/guides";
import { breadcrumbLd, pageMetadata } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

const PATH = "/guides";
const crumbs = [{ name: "Guides", path: PATH }];

export const metadata = pageMetadata({
  title: "Guides de l'apport d'affaires : contrat, commission, fiscalité",
  description:
    "Nos guides pratiques pour travailler avec des apporteurs d'affaires : définition, contrat, calcul de la commission, statut et fiscalité, développement d'un réseau.",
  path: PATH,
  keywords: [
    "guide apporteur d'affaires",
    "apport d'affaires",
    "devenir apporteur d'affaires",
    "travailler avec un apporteur d'affaires",
  ],
});

export default function GuidesPage() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd(crumbs),
          {
            "@type": "CollectionPage",
            name: "Guides de l'apport d'affaires",
            url: absoluteUrl(PATH),
            inLanguage: "fr-FR",
            hasPart: guides.map((guide) => ({
              "@type": "Article",
              headline: guide.title,
              url: absoluteUrl(`${PATH}/${guide.slug}`),
            })),
          },
        ]}
      />
      <PageHero
        crumbs={crumbs}
        eyebrow="Guides"
        title="Tout savoir sur l'apport d'affaires"
        description="Définition, contrat, commission, fiscalité, animation du réseau : des guides concrets pour les entreprises qui travaillent avec des apporteurs d'affaires."
      />
      <Section className="pt-0 sm:pt-0">
        <Container className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {guides.map((guide) => (
            <GuideCard key={guide.slug} guide={guide} />
          ))}
        </Container>
      </Section>
      <CtaBand />
    </>
  );
}
