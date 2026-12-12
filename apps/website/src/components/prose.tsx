import { cn } from "@reffo/ui";
import { Info, Lightbulb, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";

const TONES = {
  info: { icon: Info, className: "border-info/25 bg-info-soft text-info-fg" },
  tip: { icon: Lightbulb, className: "border-brand/25 bg-primary-soft text-primary-fg-soft" },
  warning: { icon: TriangleAlert, className: "border-warning/30 bg-warning-soft text-warning-fg" },
};

export function Callout({
  tone = "info",
  title,
  children,
}: {
  tone?: keyof typeof TONES;
  title: string;
  children: ReactNode;
}) {
  const { icon: Icon, className } = TONES[tone];
  return (
    <aside className={cn("not-prose rounded-card my-8 flex gap-3 border p-5", className)}>
      <Icon className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <div className="flex flex-col gap-1.5">
        <p className="font-semibold">{title}</p>
        <div className="text-fg leading-relaxed [&_a]:font-medium [&_a]:underline">{children}</div>
      </div>
    </aside>
  );
}

export function KeyTakeaways({ items }: { items: ReactNode[] }) {
  return (
    <aside className="not-prose rounded-card border-border bg-surface shadow-card my-8 border p-5 sm:p-6">
      <p className="text-fg font-semibold">L&apos;essentiel</p>
      <ul className="text-fg mt-3 flex list-disc flex-col gap-2 pl-5 leading-relaxed marker:text-brand">
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    </aside>
  );
}
