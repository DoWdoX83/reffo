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
    <Card className={cn("flex min-w-0 flex-col gap-2 p-4 sm:gap-3 sm:p-5", className)}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-fg-muted text-xs font-medium sm:text-sm">{label}</p>
        {Icon && <Icon aria-hidden="true" className="text-fg-subtle size-4" />}
      </div>
      <p className="tabular text-fg text-xl font-semibold tracking-tight break-words sm:text-2xl lg:text-[1.75rem]">
        {value}
      </p>
      {hint && <p className="text-fg-muted text-xs">{hint}</p>}
    </Card>
  );
}
