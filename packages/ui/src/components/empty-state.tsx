import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "../lib/cn";

/** Empty list placeholder with a single, explicit next action. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon?: LucideIcon;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 py-12 text-center",
        className,
      )}
    >
      {Icon && (
        <span className="rounded-card bg-primary-soft text-primary-fg-soft flex size-12 items-center justify-center">
          <Icon aria-hidden="true" className="size-5" />
        </span>
      )}
      <div className="flex max-w-sm flex-col gap-1">
        <h3 className="text-fg text-base font-semibold">{title}</h3>
        {description && <p className="text-fg-muted text-sm">{description}</p>}
      </div>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
