import { Badge, Button } from "@reffo/ui";
import {
  ArrowRight,
  BellRing,
  FileSignature,
  Send,
  Sheet,
  SearchX,
  UserPlus,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { CheckList, CtaBand, FaqSection, HeroGlow, SignUpButtons } from "@/components/blocks";
import { FeatureCard, GuideCard, SolutionCard } from "@/components/cards";
import { JsonLd } from "@/components/json-ld";
import { Container, Section, SectionHeading } from "@/components/layout";
import { FeatureVisual, HeroVisual } from "@/components/mockups";
import { PricingPlans } from "@/components/pricing";
import { features } from "@/content/features";
import { guides } from "@/content/guides";
import { solutions } from "@/content/solutions";
import { type Faq, faqLd, pageMetadata, softwareLd } from "@/lib/seo";
import { links, site } from "@/lib/site";

export const metadata = pageMetadata({
  title: "Reffo · Logiciel de gestion des apporteurs d'affaires et des commissions",
  absoluteTitle: true,
  description: site.description,
  path: "/",
  keywords: [
    "logiciel apporteur d'affaires",
    "gestion apporteurs d'affaires",
    "plateforme apporteurs d'affaires",
    "commission apporteur d'affaires",
    "programme de parrainage B2B",
    "logiciel de recommandation",
  ],
});

const PAINS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: Sheet,
    title: "Un tableur qui ne suit plus",
    body: "Recommandations reçues par SMS, montants recopiés à la main, commissions recalculées chaque mois : les erreurs finissent par coûter cher.",
  },
  {
    icon: SearchX,
    title: "Des apporteurs dans le flou",
    body: "Sans nouvelles de leurs recommandations, ils relancent, doutent, puis arrêtent de recommander. Votre meilleur canal s'essouffle.",
  },
  {
    icon: Wallet,
    title: "Des paiements laborieux",
    body: "Calculer, vérifier, virer, justifier : le versement des commissions mobilise la comptabilité tous les mois.",
  },
];

const STEPS: { icon: LucideIcon; title: string; body: string }[] = [
  {
    icon: UserPlus,
    title: "Invitez vos apporteurs",
    body: "Vous choisissez un barème, l'apporteur reçoit son invitation et signe son contrat en ligne.",
  },
  {
    icon: Send,
    title: "Ils transmettent leurs affaires",
    body: "Depuis leur téléphone, en une minute, avec l'accord du prospect pour être recontacté.",
  },
  {
    icon: FileSignature,
    title: "Vous signez, la commission se calcule",
    body: "À la signature, Reffo applique le barème du contrat. L'apporteur est notifié aussitôt.",
  },
  {
    icon: BellRing,
    title: "Vous payez chaque mois",
    body: "Une fois le client encaissé, la commission devient due et part dans le relevé mensuel.",
  },
];

const HOME_FAQS: Faq[] = [
  {
    question: "Qu'est-ce qu'un logiciel de gestion des apporteurs d'affaires ?",
    answer:
      "C'est un outil qui centralise votre réseau d'apporteurs : réception des recommandations, suivi des affaires, calcul des commissions, contrats et paiements. Il remplace les tableurs et les échanges par e-mail ou SMS, et donne à chaque apporteur un espace pour suivre ses affaires.",
  },
  {
    question: "Combien coûte Reffo ?",
    answer: `${site.price.monthly} € HT par mois ou ${site.price.yearly} € HT par an et par organisation, sans engagement. Les apporteurs et les membres de votre équipe sont illimités, sans surcoût.`,
  },
  {
    question: "Mes apporteurs doivent-ils payer ?",
    answer:
      "Non. L'espace apporteur est entièrement gratuit. Un apporteur peut même travailler avec plusieurs entreprises depuis le même compte.",
  },
  {
    question: "Comment les commissions sont-elles calculées ?",
    answer:
      "Selon le barème rattaché au contrat de l'apporteur : pourcentage du montant signé (avec minimum et maximum possibles), montant fixe par affaire, ou paliers selon le nombre d'affaires ou le chiffre d'affaires, en mode progressif ou rétroactif. Le calcul est automatique à la signature.",
  },
  {
    question: "Puis-je payer mes apporteurs via Reffo ?",
    answer:
      "Oui, c'est optionnel. Vous pouvez payer vos apporteurs vous-même et marquer le mois comme payé, ou laisser Reffo prélever le total en une fois et verser chaque apporteur. Ce service coûte 1 % du montant versé, avec un minimum de 3,50 € par apporteur et par mois.",
  },
  {
    question: "Chaque apporteur voit-il uniquement ses propres affaires ?",
    answer:
      "Oui. L'isolation des données est appliquée directement dans la base de données : un apporteur n'accède qu'aux affaires qu'il a transmises et à ses propres commissions.",
  },
];

const SHOWCASE = ["commissions-apporteurs", "espace-apporteur", "paiement-commissions"]
  .map((slug) => features.find((f) => f.slug === slug))
  .filter((f) => f !== undefined);

export default function HomePage() {
  return (
    <>
      <JsonLd data={[softwareLd, faqLd(HOME_FAQS)]} />

      {/* Hero */}
      <div className="relative overflow-hidden">
        <HeroGlow />
        <Container className="relative flex flex-col items-center gap-8 pt-14 pb-24 text-center sm:pt-20 sm:pb-32">
          <Link href="/fonctionnalites/espace-apporteur" className="rounded-pill">
            <Badge tone="brand" dot className="px-3 py-1 text-[13px]">
              Notifications en temps réel pour vos apporteurs
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Badge>
          </Link>
          <h1 className="text-fg max-w-4xl text-4xl font-extrabold tracking-[-0.04em] text-balance sm:text-6xl">
            Le logiciel pour gérer vos{" "}
            <span className="text-brand">apporteurs d&apos;affaires</span> et leurs commissions
          </h1>
          <p className="text-fg-muted max-w-2xl text-lg leading-relaxed text-pretty sm:text-xl">
            Recommandations, suivi des affaires, calcul automatique des commissions, contrats signés
            en ligne et paiements mensuels. Tout votre réseau d&apos;apporteurs au même endroit.
          </p>
          <SignUpButtons secondary={{ href: "/fonctionnalites", label: "Voir les fonctionnalités" }} />
          <p className="text-fg-muted text-sm">
            {site.price.monthly} € HT/mois · apporteurs illimités · sans engagement
          </p>
          <div className="mt-10 w-full">
            <HeroVisual />
          </div>
        </Container>
      </div>

      {/* Pains */}
      <Section className="bg-surface border-border border-y">
        <Container className="flex flex-col gap-12">
          <SectionHeading
            eyebrow="Le problème"
            title="La recommandation rapporte. La gérer à la main, beaucoup moins."
            description="Vos apporteurs vous envoient vos meilleurs clients. Mais entre les tableurs, les relances et les virements, le canal le plus rentable devient le plus pénible à gérer."
          />
          <div className="grid gap-6 md:grid-cols-3">
            {PAINS.map(({ icon: Icon, title, body }) => (
              <div key={title} className="flex flex-col gap-3">
                <span className="bg-danger-soft text-danger-fg flex size-11 items-center justify-center rounded-[0.8rem]">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="text-fg text-lg font-semibold">{title}</h3>
                <p className="text-fg-muted leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </Container>
      </Section>

      {/* How it works */}
      <Section>
        <Container className="flex flex-col gap-12">
          <SectionHeading
            eyebrow="Comment ça marche"
            title="De la recommandation au paiement, sans ressaisie"
            description="Reffo suit tout le cycle de vie d'une affaire apportée, et prévient chacun au bon moment."
          />
          <ol className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {STEPS.map(({ icon: Icon, title, body }, index) => (
              <li
                key={title}
                className="rounded-card border-border bg-surface shadow-card relative flex flex-col gap-3 border p-6"
              >
                <span className="text-fg-subtle absolute top-5 right-5 text-sm font-semibold tabular">
                  0{index + 1}
                </span>
                <span className="bg-primary-soft text-primary-fg-soft flex size-11 items-center justify-center rounded-[0.8rem]">
                  <Icon className="size-5" aria-hidden="true" />
                </span>
                <h3 className="text-fg text-lg font-semibold tracking-tight">{title}</h3>
                <p className="text-fg-muted leading-relaxed">{body}</p>
              </li>
            ))}
          </ol>
        </Container>
      </Section>

      {/* Features grid */}
      <Section className="pt-0 sm:pt-0">
        <Container className="flex flex-col gap-12">
          <SectionHeading
            eyebrow="Fonctionnalités"
            title="Tout ce qu'il faut pour piloter un réseau d'apporteurs"
          />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((feature) => (
              <FeatureCard key={feature.slug} feature={feature} />
            ))}
          </div>
        </Container>
      </Section>

      {/* Showcase */}
      <Section className="bg-surface border-border border-y">
        <Container className="flex flex-col gap-24">
          {SHOWCASE.map((feature, index) => (
            <div
              key={feature.slug}
              className="grid items-center gap-10 lg:grid-cols-2 lg:gap-16"
            >
              <div className={index % 2 === 1 ? "lg:order-2" : undefined}>
                <SectionHeading
                  align="left"
                  eyebrow={feature.name}
                  title={feature.title}
                  description={feature.intro}
                />
                <CheckList
                  className="mt-6 flex flex-col gap-3"
                  items={(feature.sections[0]?.points ?? []).slice(0, 4)}
                />
                <Button asChild variant="link" className="mt-6 h-auto px-0">
                  <Link href={`/fonctionnalites/${feature.slug}`}>
                    Découvrir : {feature.name.toLowerCase()}
                    <ArrowRight aria-hidden="true" />
                  </Link>
                </Button>
              </div>
              <div className="bg-background rounded-[1.5rem] p-4 sm:p-8">
                <FeatureVisual kind={feature.mockup} />
              </div>
            </div>
          ))}
        </Container>
      </Section>

      {/* Partners are free */}
      <Section>
        <Container>
          <div className="bg-primary-soft grid items-center gap-8 rounded-[1.5rem] p-8 sm:p-12 lg:grid-cols-[1.4fr_1fr]">
            <div className="flex flex-col gap-4">
              <h2 className="text-fg text-3xl font-bold tracking-[-0.03em] text-balance">
                Gratuit pour vos apporteurs. Simple comme un SMS.
              </h2>
              <p className="text-fg-muted text-lg leading-relaxed">
                Vos apporteurs ne paient rien. Ils transmettent une affaire depuis leur téléphone,
                suivent son avancement et sont prévenus dès qu&apos;elle est signée et payée. Un même
                compte leur permet de travailler avec plusieurs entreprises.
              </p>
            </div>
            <div className="flex flex-col gap-3 lg:items-end">
              <Button asChild size="lg">
                <Link href="/fonctionnalites/espace-apporteur">
                  Découvrir l&apos;espace apporteur
                  <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="ghost">
                <a href={links.partnerSignIn}>Je suis apporteur : me connecter</a>
              </Button>
            </div>
          </div>
        </Container>
      </Section>

      {/* Solutions */}
      <Section className="pt-0 sm:pt-0">
        <Container className="flex flex-col gap-12">
          <SectionHeading
            eyebrow="Secteurs"
            title="Pensé pour les métiers où la recommandation fait vendre"
            description="Courtage, immobilier, services B2B, rénovation : chaque secteur a ses apporteurs et ses règles. Reffo s'adapte aux vôtres."
          />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {solutions.map((solution) => (
              <SolutionCard key={solution.slug} solution={solution} />
            ))}
          </div>
        </Container>
      </Section>

      {/* Pricing */}
      <Section className="bg-surface border-border border-y">
        <Container className="flex flex-col gap-12">
          <SectionHeading
            eyebrow="Tarifs"
            title="Un prix simple, des apporteurs illimités"
            description="Pas de prix par apporteur ni par utilisateur. Vous développez votre réseau sans que la facture suive."
          />
          <PricingPlans />
          <p className="text-fg-muted text-center text-sm">
            Paiement des apporteurs via Reffo en option : 1 % du montant versé, minimum 3,50 € par
            apporteur et par mois.{" "}
            <Link href="/tarifs" className="text-primary-fg-soft font-medium underline-offset-4 hover:underline">
              Détail des tarifs
            </Link>
          </p>
        </Container>
      </Section>

      {/* Guides */}
      <Section>
        <Container className="flex flex-col gap-12">
          <SectionHeading
            eyebrow="Guides"
            title="Tout savoir sur l'apport d'affaires"
            description="Définition, contrat, commission, fiscalité : nos guides pratiques pour travailler sereinement avec vos apporteurs."
          />
          <div className="grid gap-6 md:grid-cols-3">
            {guides.slice(0, 3).map((guide) => (
              <GuideCard key={guide.slug} guide={guide} />
            ))}
          </div>
          <div className="flex justify-center">
            <Button asChild variant="secondary">
              <Link href="/guides">Tous les guides</Link>
            </Button>
          </div>
        </Container>
      </Section>

      <FaqSection faqs={HOME_FAQS} />
      <CtaBand />
    </>
  );
}
