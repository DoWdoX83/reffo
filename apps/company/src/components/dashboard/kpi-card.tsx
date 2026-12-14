import { Card, cn } from "@reffo/ui";
import { ArrowDown, ArrowUp, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

const TONES = {
  brand: "bg-primary-soft text-primary-fg-soft",
  accent: "bg-accent-soft text-accent-fg",
} as const;

export function KpiCard({
  label,
  value,
  icon: Icon,
  tone = "brand",
  trend,
  trendHint,
  redacted,
}: {
  redacted?: boolean;
  label: string;
  value: ReactNode;
  icon: LucideIcon;
  tone?: keyof typeof TONES;
  /** Percentage change; hidden when null. */
  trend?: number | null;
  trendHint?: string;
}) {
  return (
    <Card className="flex min-w-0 flex-col gap-3 p-4 sm:gap-4 sm:p-5">
      <span
        className={cn(
          "rounded-control flex size-9 items-center justify-center sm:size-10",
          TONES[tone],
        )}
      >
        <Icon className="size-4 sm:size-5" aria-hidden="true" />
      </span>
      <div className="flex flex-col gap-1">
        <p className="text-fg-muted text-xs font-medium sm:text-sm">{label}</p>
        <div
          className={cn("flex flex-wrap items-center gap-2", redacted && "blur-[7px] select-none")}
          aria-hidden={redacted || undefined}
        >
          <p className="tabular text-fg text-xl font-semibold tracking-tight break-words sm:text-2xl lg:text-[1.75rem]">
            {value}
          </p>
          {trend != null && (
            <span
              title={trendHint}
              className={cn(
                "rounded-control inline-flex items-center gap-0.5 px-1.5 py-0.5 text-xs font-semibold",
                trend >= 0 ? "bg-success-soft text-success-fg" : "bg-danger-soft text-danger-fg",
              )}
            >
              {trend >= 0 ? (
                <ArrowUp className="size-3" aria-hidden="true" />
              ) : (
                <ArrowDown className="size-3" aria-hidden="true" />
              )}
              {trend >= 0 ? "+" : ""}
              {trend}%
            </span>
          )}
        </div>
      </div>
    </Card>
  );
}
