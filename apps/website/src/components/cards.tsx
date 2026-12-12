import { ArrowRight, Clock } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import type { Feature } from "@/content/features";
import type { Guide } from "@/content/guides";
import type { Solution } from "@/content/solutions";

function IconTile({ icon: Icon }: { icon: Feature["icon"] }) {
  return (
    <span className="bg-primary-soft text-primary-fg-soft flex size-11 items-center justify-center rounded-[0.8rem]">
      <Icon className="size-5" aria-hidden="true" />
    </span>
  );
}

function CardLink({ href, more, children }: { href: string; more: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="rounded-card border-border bg-surface shadow-card group hover:shadow-raised hover:border-border-strong flex h-full flex-col gap-4 border p-6 transition-[box-shadow,border-color]"
    >
      {children}
      <span className="text-primary-fg-soft mt-auto inline-flex items-center gap-1.5 text-sm font-medium">
        {more}
        <ArrowRight
          className="size-4 transition-transform group-hover:translate-x-0.5"
          aria-hidden="true"
        />
      </span>
    </Link>
  );
}

export function FeatureCard({ feature }: { feature: Feature }) {
  return (
    <CardLink href={`/fonctionnalites/${feature.slug}`} more="En savoir plus">
      <IconTile icon={feature.icon} />
      <h3 className="text-fg text-lg font-semibold tracking-tight">{feature.name}</h3>
      <p className="text-fg-muted leading-relaxed">{feature.summary}</p>
    </CardLink>
  );
}

export function SolutionCard({ solution }: { solution: Solution }) {
  return (
    <CardLink href={`/solutions/${solution.slug}`} more="Voir la solution">
      <IconTile icon={solution.icon} />
      <h3 className="text-fg text-lg font-semibold tracking-tight">{solution.name}</h3>
      <p className="text-fg-muted line-clamp-3 leading-relaxed">{solution.intro}</p>
    </CardLink>
  );
}

export function GuideCard({ guide }: { guide: Guide }) {
  return (
    <CardLink href={`/guides/${guide.slug}`} more="Lire le guide">
      <span className="text-fg-muted inline-flex items-center gap-1.5 text-xs font-medium">
        <Clock className="size-3.5" aria-hidden="true" />
        {guide.readingMinutes} min de lecture
      </span>
      <h3 className="text-fg text-lg font-semibold tracking-tight text-balance">{guide.title}</h3>
      <p className="text-fg-muted line-clamp-3 leading-relaxed">{guide.description}</p>
    </CardLink>
  );
}
