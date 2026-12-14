import { Badge, Button, cn } from "@reffo/ui";
import { ArrowRight } from "lucide-react";
import { links, site } from "@/lib/site";
import { CheckList } from "./blocks";

export const PRICING_INCLUDED = [
  "Apporteurs illimités, gratuits pour eux",
  "Membres d'équipe illimités, avec rôles et permissions",
  "Barèmes de commission : pourcentage, fixe ou paliers",
  "Calcul automatique de la commission à la signature",
  "Contrats d'apporteur générés et signés en ligne",
  "Relevés mensuels et suivi des paiements",
  "Statistiques, conversion et classement des apporteurs",
  "Notifications en temps réel pour l'équipe et les apporteurs",
];

const yearlySaving = site.price.monthly * 12 - site.price.yearly;

function Plan({
  name,
  price,
  period,
  note,
  highlighted,
}: {
  name: string;
  price: number;
  period: string;
  note: string;
  highlighted?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-card bg-surface flex flex-col gap-6 border p-6 sm:p-8",
        highlighted
          ? "border-brand shadow-raised ring-brand/15 ring-4"
          : "border-border shadow-card",
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-fg text-lg font-semibold">{name}</h3>
        {highlighted && <Badge tone="brand">{yearlySaving} € économisés</Badge>}
      </div>
      <div>
        <p className="text-fg flex items-baseline gap-1.5">
          <span className="tabular text-5xl font-bold tracking-[-0.04em]">{price} €</span>
          <span className="text-fg-muted">HT / {period}</span>
        </p>
        <p className="text-fg-muted mt-2 text-sm">{note}</p>
      </div>
      <Button asChild size="lg" variant={highlighted ? "primary" : "secondary"} block>
        <a href={links.signUp}>
          Choisir cette formule
          <ArrowRight aria-hidden="true" />
        </a>
      </Button>
    </div>
  );
}

export function PricingPlans() {
  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_1fr_1.15fr] lg:items-start">
      <Plan
        name="Mensuel"
        price={site.price.monthly}
        period="mois"
        note="Par organisation. Sans engagement, résiliable à tout moment."
      />
      <Plan
        name="Annuel"
        price={site.price.yearly}
        period="an"
        note="Par organisation. Deux mois offerts par rapport au mensuel."
        highlighted
      />
      <div className="flex flex-col gap-4 lg:pl-4">
        <p className="text-fg font-semibold">Tout est inclus, dans les deux formules :</p>
        <CheckList items={PRICING_INCLUDED} />
      </div>
    </div>
  );
}
