import type { DealStageEvent, StageCategory } from "@reffo/types";
import { cn } from "@reffo/ui";
import { stageProgression } from "@reffo/utils";
import { Check } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";

const CURRENT: Record<StageCategory, string> = {
  new: "bg-accent text-fg-inverse",
  in_progress: "bg-accent text-fg-inverse",
  won: "bg-success-fg text-fg-inverse",
  completed: "bg-success-fg text-fg-inverse",
  lost: "bg-danger-fg text-fg-inverse",
};

/** Stages already reached, then the current one (no log of every change). */
export function StageProgress({ history }: { history: DealStageEvent[] }) {
  const t = useTranslations("stageProgress");
  const format = useFormatter();
  const { previous, current } = stageProgression(history);
  if (!current) return null;
  const date = (at: string) => format.dateTime(new Date(at), { dateStyle: "medium" });
  const steps = [
    ...previous.map((s) => ({ ...s, isCurrent: false })),
    { ...current, isCurrent: true },
  ];

  return (
    <ol className="flex flex-col">
      {steps.map((step, index) => (
        <li key={step.stageName} className="relative flex gap-3 pb-5 last:pb-0">
          {index < steps.length - 1 && (
            <span
              className="bg-border absolute top-6 left-[11px] h-[calc(100%-1.5rem)] w-px"
              aria-hidden="true"
            />
          )}
          <span
            className={cn(
              "flex size-6 shrink-0 items-center justify-center rounded-full",
              step.isCurrent ? CURRENT[step.stageCategory] : "bg-surface-muted text-fg-muted",
            )}
            aria-hidden="true"
          >
            {step.isCurrent ? (
              <span className="size-2 rounded-full bg-current" />
            ) : (
              <Check className="size-3.5" />
            )}
          </span>
          <div className="flex flex-col pt-0.5">
            <span className={cn("text-sm", step.isCurrent ? "font-semibold" : "text-fg-muted")}>
              {step.stageName}
            </span>
            <span className="text-fg-muted text-xs">
              {step.isCurrent ? t("since", { date: date(step.at) }) : date(step.at)}
            </span>
          </div>
        </li>
      ))}
    </ol>
  );
}
