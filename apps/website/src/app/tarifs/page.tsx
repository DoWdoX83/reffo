import { Badge, Card } from "@reffo/ui";
import { Banknote, Landmark } from "lucide-react";
import { CheckList, CtaBand, FaqSection, PageHero } from "@/components/blocks";
import { JsonLd } from "@/components/json-ld";
import { Container, Section, SectionHeading } from "@/components/layout";
import { PricingPlans } from "@/components/pricing";
import { breadcrumbLd, type Faq, faqLd, pageMetadata, softwareLd } from "@/lib/seo";
import { site } from "@/lib/site";

const PATH = "/tarifs";
const crumbs = [{ name: "Tarifs", path: PATH }];

export const metadata = pageMetadata({
  title: `Tarifs : ${site.price.monthly} € HT/mois, apporteurs illimités`,
  description: `Reffo coûte ${site.price.monthly} € HT par mois ou ${site.price.yearly} € HT par an et par organisation. Apporteurs et membres illimités, sans engagement, gratuit pour les apporteurs.`,
  path: PATH,
  keywords: [
    "prix logiciel apporteur d'affaires",
    "tarif gestion apporteurs",
    "logiciel apporteurs d'affaires pas cher",
  ],
});

const PRICING_FAQS: Faq[] = [
  {
    question: "Le prix dépend-il du nombre d'apporteurs ?",
    answer: `Non. Le prix est fixe par organisation : ${site.price.monthly} € HT par mois ou ${site.price.yearly} € HT par an, que vous ayez 3 ou 300 apporteurs, et quel que soit le nombre de membres dans votre équipe.`,
  },
  {
    question: "Y a-t-il un engagement ?",
    answer:
      "Non. L'abonnement mensuel se résilie à tout moment. L'abonnement annuel revient à deux mois offerts par rapport au mensuel.",
  },
  {
    question: "Les apporteurs paient-ils quelque chose ?",
    answer:
      "Non, jamais. Leur espace est gratuit, et ils peuvent travailler avec plusieurs entreprises depuis le même compte.",
  },
  {
    question: "Le paiement des commissions est-il inclus ?",
    answer:
      "Le calcul, le suivi et les relevés de commissions sont inclus. Pour le versement, vous avez le choix : payer vous-même vos apporteurs (gratuit), ou confier le paiement à Reffo, facturé 1 % du montant versé, avec un minimum de 3,50 € par apporteur et par mois.",
  },
  {
    question: "Comment fonctionne le paiement via Reffo ?",
    answer:
      "Chaque mois, à la date que vous choisissez, Reffo prélève par prélèvement SEPA le total des commissions devenues dues, plus les frais de service, puis reverse à chaque apporteur sa part via Stripe, notre prestataire de paiement agréé.",
  },
  {
    question: "Les prix sont-ils HT ?",
    answer: "Oui, tous les prix sont indiqués hors taxes. La TVA française s'applique en sus.",
  },
];

export default function PricingPage() {
  return (
    <>
      <JsonLd data={[breadcrumbLd(crumbs), softwareLd, faqLd(PRICING_FAQS)]} />
      <PageHero
        crumbs={crumbs}
        eyebrow="Tarifs"
        title="Un prix unique. Des apporteurs illimités."
        description="Pas de prix par apporteur, pas de prix par utilisateur, pas de commission sur vos affaires. Un abonnement simple pour toute votre organisation."
      />

      <Section className="pt-0 sm:pt-0">
        <Container>
          <PricingPlans />
        </Container>
      </Section>

      <Section className="bg-surface border-border border-y">
        <Container className="flex flex-col gap-12">
          <SectionHeading
            eyebrow="Paiement des commissions"
            title="Payez vos apporteurs comme vous le souhaitez"
            description="Le calcul et le suivi des commissions sont toujours inclus. Pour le versement, deux options au choix."
          />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="flex flex-col gap-5 p-6 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <span className="bg-surface-muted text-fg flex size-11 items-center justify-center rounded-[0.8rem]">
                  <Banknote className="size-5" aria-hidden="true" />
                </span>
                <Badge tone="success">Inclus</Badge>
              </div>
              <h3 className="text-fg text-xl font-semibold">Vous payez vous-même</h3>
              <p className="text-fg-muted leading-relaxed">
                Vous réglez vos apporteurs par virement, comme aujourd&apos;hui, puis marquez le
                mois comme payé. Reffo génère le relevé acquitté pour chaque apporteur.
              </p>
              <CheckList
                items={[
                  "Relevé mensuel détaillé par apporteur",
                  "Statut payé visible par l'apporteur",
                  "Aucun frais supplémentaire",
                ]}
              />
            </Card>
            <Card className="border-brand/40 flex flex-col gap-5 p-6 sm:p-8">
              <div className="flex items-center justify-between gap-3">
                <span className="bg-primary-soft text-primary-fg-soft flex size-11 items-center justify-center rounded-[0.8rem]">
                  <Landmark className="size-5" aria-hidden="true" />
                </span>
                <Badge tone="brand">1 % · min. 3,50 €</Badge>
              </div>
              <h3 className="text-fg text-xl font-semibold">Reffo paie pour vous</h3>
              <p className="text-fg-muted leading-relaxed">
                Un seul prélèvement SEPA par mois, et chaque apporteur reçoit sa commission
                directement sur son compte. Fini les dizaines de virements à saisir.
              </p>
              <CheckList
                items={[
                  "Un prélèvement unique, à la date de votre choix",
                  "Versement à chaque apporteur via Stripe",
                  "1 % du montant versé, minimum 3,50 € par apporteur et par mois",
                ]}
              />
            </Card>
          </div>
          <p className="text-fg-muted text-center text-sm">
            Exemple : un mois où vous versez 1 000 € à un apporteur et 150 € à un autre, les frais
            s&apos;élèvent à 10 € + 3,50 € = 13,50 €. Aucun frais un mois sans commission.
          </p>
        </Container>
      </Section>

      <FaqSection faqs={PRICING_FAQS} title="Questions sur les tarifs" />
      <CtaBand />
    </>
  );
}
