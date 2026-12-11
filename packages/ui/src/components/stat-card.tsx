import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../lib/cn";
import { Card } from "./card";

export function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  className,
}: {
  label: ReactNode;
  value: ReactNode;
  hint?: ReactNode;
  icon?: LucideIcon;
  className?: string;
}) {
  return (
    <Card className={cn("flex flex-col gap-3 p-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-fg-muted text-sm font-medium">{label}</p>
        {Icon && <Icon aria-hidden="true" className="text-fg-subtle size-4" />}
      </div>
      <p className="tabular text-fg text-2xl font-semibold tracking-tight sm:text-[1.75rem]">
        {value}
      </p>
      {hint && <p className="text-fg-muted text-xs">{hint}</p>}
    </Card>
  );
}
