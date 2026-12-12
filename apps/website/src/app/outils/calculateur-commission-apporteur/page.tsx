import Link from "next/link";
import { CtaBand, FaqSection, PageHero } from "@/components/blocks";
import { JsonLd } from "@/components/json-ld";
import { Container, Section } from "@/components/layout";
import { breadcrumbLd, type Faq, faqLd, pageMetadata } from "@/lib/seo";
import { absoluteUrl } from "@/lib/site";
import { CommissionCalculator } from "./calculator";

const PATH = "/outils/calculateur-commission-apporteur";
const crumbs = [{ name: "Calculateur de commission d'apporteur", path: PATH }];

export const metadata = pageMetadata({
  title: "Calculateur de commission d'apporteur d'affaires (gratuit)",
  description:
    "Calculez gratuitement la commission d'un apporteur d'affaires : pourcentage avec minimum et plafond, montant fixe, ou paliers progressifs et rétroactifs. Résultat immédiat.",
  path: PATH,
  keywords: [
    "calcul commission apporteur d'affaires",
    "calculateur commission",
    "simulateur commission apporteur",
    "commission par paliers calcul",
    "commission progressive rétroactive",
  ],
});

const CALCULATOR_FAQS: Faq[] = [
  {
    question: "Comment calculer la commission d'un apporteur d'affaires ?",
    answer:
      "Multipliez le montant hors taxes de l'affaire par le taux prévu au contrat. Par exemple, 10 % d'une affaire de 8 000 € HT donnent 800 €. Si le contrat prévoit un minimum ou un plafond par affaire, ils s'appliquent ensuite.",
  },
  {
    question: "Comment calculer une commission par paliers ?",
    answer:
      "En mode progressif, chaque affaire est commissionnée au taux du palier dans lequel elle tombe. En mode rétroactif, le taux du dernier palier atteint s'applique à toutes les affaires de la période. Le calculateur affiche les deux résultats côte à côte.",
  },
  {
    question: "La commission se calcule-t-elle sur le HT ?",
    answer:
      "C'est l'usage : la commission est généralement calculée sur le montant hors taxes signé avec le client. Vérifiez ce que prévoit votre contrat d'apporteur.",
  },
  {
    question: "Les résultats du calculateur ont-ils une valeur contractuelle ?",
    answer:
      "Non, il s'agit d'une simulation. Le montant dû est celui qui découle de votre contrat d'apporteur d'affaires. Avec Reffo, ce calcul est fait automatiquement à chaque affaire signée, selon le barème du contrat.",
  },
];

export default function CalculatorPage() {
  return (
    <>
      <JsonLd
        data={[
          breadcrumbLd(crumbs),
          faqLd(CALCULATOR_FAQS),
          {
            "@type": "WebApplication",
            name: "Calculateur de commission d'apporteur d'affaires",
            url: absoluteUrl(PATH),
            applicationCategory: "BusinessApplication",
            operatingSystem: "Web",
            inLanguage: "fr-FR",
            isAccessibleForFree: true,
            offers: { "@type": "Offer", price: 0, priceCurrency: "EUR" },
          },
        ]}
      />
      <PageHero
        crumbs={crumbs}
        eyebrow="Outil gratuit"
        title="Calculateur de commission d'apporteur d'affaires"
        description="Simulez la rémunération de vos apporteurs en quelques secondes : pourcentage avec minimum et plafond, montant fixe par affaire, ou barème par paliers progressif ou rétroactif."
      />

      <Section className="pt-0 sm:pt-0">
        <Container className="max-w-5xl">
          <CommissionCalculator />
        </Container>
      </Section>

      <Section className="bg-surface border-border border-y">
        <Container className="prose-reffo max-w-3xl">
          <h2>Comment utiliser ce calculateur ?</h2>
          <p>
            Choisissez le type de commission prévu (ou envisagé) dans votre contrat d&apos;apporteur,
            puis saisissez vos montants. Le résultat se met à jour instantanément.
          </p>
          <ul>
            <li>
              <strong>Pourcentage</strong> : la commission est un pourcentage du montant HT de
              l&apos;affaire. Le minimum garantit une rémunération correcte sur les petites
              affaires ; le plafond limite le coût des très grosses.
            </li>
            <li>
              <strong>Montant fixe</strong> : chaque affaire signée rapporte la même somme, quel que
              soit son montant.
            </li>
            <li>
              <strong>Paliers</strong> : le taux augmente avec le nombre d&apos;affaires signées sur
              la période. Le calculateur compare le mode progressif et le mode rétroactif.
            </li>
          </ul>
          <h2>Quel taux de commission choisir ?</h2>
          <p>
            Il n&apos;existe pas de taux standard. Partez de votre marge sur une affaire type et de
            la part que vous acceptez de consacrer à l&apos;acquisition d&apos;un client. Notre
            guide détaille la méthode, exemples à l&apos;appui :{" "}
            <Link href="/guides/commission-apporteur-affaires">
              comment calculer et fixer la commission d&apos;un apporteur
            </Link>
            .
          </p>
          <h2>Automatisez le calcul pour tous vos apporteurs</h2>
          <p>
            Avec Reffo, le barème est rattaché au contrat signé par chaque apporteur, et la
            commission est calculée automatiquement à chaque affaire signée : pourcentage, fixe ou
            paliers, avec remise à zéro mensuelle, trimestrielle ou annuelle.{" "}
            <Link href="/fonctionnalites/commissions-apporteurs">
              Découvrir le calcul automatique des commissions
            </Link>
            .
          </p>
        </Container>
      </Section>

      <FaqSection faqs={CALCULATOR_FAQS} />
      <CtaBand />
    </>
  );
}
