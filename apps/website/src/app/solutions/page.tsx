import { CtaBand, PageHero, SignUpButtons } from "@/components/blocks";
import { SolutionCard } from "@/components/cards";
import { JsonLd } from "@/components/json-ld";
import { Container, Section } from "@/components/layout";
import { solutions } from "@/content/solutions";
import { breadcrumbLd, pageMetadata } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";

const PATH = "/solutions";
const crumbs = [{ name: "Secteurs", path: PATH }];

export const metadata = pageMetadata({
  title: "Logiciel apporteurs d'affaires par secteur d'activité",
  description:
    "Courtage en assurance, immobilier, agences web et ESN, rénovation énergétique, expertise comptable, recrutement : Reffo s'adapte aux apporteurs et aux règles de votre métier.",
  path: PATH,
  keywords: [
    "apporteur d'affaires par secteur",
    "apporteur d'affaires assurance",
    "apporteur d'affaires immobilier",
    "apporteur d'affaires B2B",
  ],
});

export default function SolutionsPage() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd(crumbs),
          {
            "@type": "ItemList",
            itemListElement: solutions.map((solution, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: solution.name,
              url: absoluteUrl(`${PATH}/${solution.slug}`),
            })),
          },
        ]}
      />
      <PageHero
        crumbs={crumbs}
        eyebrow="Secteurs"
        title="Un réseau d'apporteurs adapté à votre métier"
        description="Chaque secteur a ses prescripteurs, ses montants et ses contraintes réglementaires. Découvrez comment Reffo s'adapte à l'apport d'affaires dans votre secteur."
      >
        <SignUpButtons
          secondary={{ href: "/fonctionnalites", label: "Voir les fonctionnalités" }}
        />
      </PageHero>
      <Section className="pt-0 sm:pt-0">
        <Container className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {solutions.map((solution) => (
            <SolutionCard key={solution.slug} solution={solution} />
          ))}
        </Container>
      </Section>
      <CtaBand />
    </>
  );
}
