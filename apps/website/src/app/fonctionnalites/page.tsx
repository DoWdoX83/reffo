import { CtaBand, PageHero, SignUpButtons } from "@/components/blocks";
import { FeatureCard } from "@/components/cards";
import { JsonLd } from "@/components/json-ld";
import { Container, Section } from "@/components/layout";
import { features } from "@/content/features";
import { breadcrumbLd, pageMetadata, softwareLd } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

const PATH = "/fonctionnalites";
const crumbs = [{ name: "Fonctionnalités", path: PATH }];

export const metadata = pageMetadata({
  title: "Fonctionnalités du logiciel de gestion des apporteurs d'affaires",
  description:
    "Suivi des affaires, calcul automatique des commissions, contrats signés en ligne, paiement mensuel, espace apporteur mobile et statistiques : toutes les fonctionnalités de Reffo.",
  path: PATH,
  keywords: [
    "fonctionnalités logiciel apporteur d'affaires",
    "outil gestion apporteurs",
    "suivi commissions apporteurs",
  ],
});

export default function FeaturesPage() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd(crumbs),
          softwareLd,
          {
            "@type": "ItemList",
            itemListElement: features.map((feature, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: feature.name,
              url: absoluteUrl(`${PATH}/${feature.slug}`),
            })),
          },
        ]}
      />
      <PageHero
        crumbs={crumbs}
        eyebrow="Fonctionnalités"
        title="Toutes les fonctionnalités pour gérer vos apporteurs d'affaires"
        description="De la recommandation au paiement de la commission, Reffo automatise chaque étape de la relation avec vos apporteurs, et leur donne un espace pour suivre leurs affaires."
      >
        <SignUpButtons secondary={{ href: "/tarifs", label: "Voir les tarifs" }} />
      </PageHero>
      <Section className="pt-0 sm:pt-0">
        <Container className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <FeatureCard key={feature.slug} feature={feature} />
          ))}
        </Container>
      </Section>
      <CtaBand />
    </>
  );
}
