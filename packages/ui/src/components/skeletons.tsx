import type { ReactNode } from "react";
import { cn } from "../lib/cn";
import { Card } from "./card";
import { Skeleton } from "./skeleton";

const LINE_WIDTHS = ["w-full", "w-11/12", "w-4/5", "w-2/3", "w-3/4", "w-1/2"];
const CELL_WIDTHS = ["w-24", "w-16", "w-20", "w-14", "w-28"];

/** Page-level wrapper: announces the loading state once for assistive technologies. */
export function PageSkeleton({
  className,
  label = "Chargement…",
  children,
}: {
  className?: string;
  label?: string;
  children: ReactNode;
}) {
  return (
    <div className={cn("flex flex-col gap-6", className)} role="status" aria-busy="true">
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function PageHeaderSkeleton({
  back = false,
  description = true,
  action = false,
}: {
  back?: boolean;
  description?: boolean;
  action?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3">
      {back && <Skeleton className="h-4 w-28" />}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <Skeleton className="h-8 w-48 sm:h-9 sm:w-64" />
          {description && <Skeleton className="h-4 w-64 max-w-full sm:w-96" />}
        </div>
        {action && <Skeleton className="h-10 w-40" />}
      </div>
    </div>
  );
}

export function StatGridSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn("grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4", className)}>
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} className="flex min-w-0 flex-col gap-3 p-4 sm:gap-4 sm:p-5">
          <Skeleton className="size-9 sm:size-10" />
          <div className="flex flex-col gap-2">
            <Skeleton className="h-3.5 w-20 max-w-full" />
            <Skeleton className="h-7 w-24 max-w-full sm:h-8" />
          </div>
        </Card>
      ))}
    </div>
  );
}

function CardHeadingSkeleton({ description = true }: { description?: boolean }) {
  return (
    <div className="flex flex-col gap-2">
      <Skeleton className="h-5 w-40" />
      {description && <Skeleton className="h-4 w-56 max-w-full" />}
    </div>
  );
}

/** A card with a title and a few text lines. */
export function CardSkeleton({
  lines = 3,
  description = true,
  className,
}: {
  lines?: number;
  description?: boolean;
  className?: string;
}) {
  return (
    <Card className={cn("flex flex-col gap-5 p-5 sm:p-6", className)}>
      <CardHeadingSkeleton description={description} />
      <div className="flex flex-col gap-3">
        {Array.from({ length: lines }, (_, i) => (
          <Skeleton key={i} className={cn("h-4", LINE_WIDTHS[i % LINE_WIDTHS.length])} />
        ))}
      </div>
    </Card>
  );
}

/** Label / value pairs, like a definition list. */
export function DetailsCardSkeleton({
  items = 4,
  className,
}: {
  items?: number;
  className?: string;
}) {
  return (
    <Card className={cn("flex flex-col gap-5 p-5 sm:p-6", className)}>
      <CardHeadingSkeleton description={false} />
      <div className="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
        {Array.from({ length: items }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-3.5 w-20" />
            <Skeleton className={cn("h-4", i % 2 ? "w-28" : "w-36")} />
          </div>
        ))}
      </div>
    </Card>
  );
}

/** A table on large screens, stacked rows on mobile. */
export function ListSkeleton({
  rows = 6,
  columns = 4,
  title = false,
  className,
}: {
  rows?: number;
  columns?: number;
  title?: boolean;
  className?: string;
}) {
  return (
    <Card className={cn("overflow-hidden p-0", className)}>
      {title && (
        <div className="border-border border-b p-5 sm:px-6">
          <CardHeadingSkeleton />
        </div>
      )}
      <div className="border-border hidden items-center gap-6 border-b px-5 py-3 md:flex">
        <div className="flex-1">
          <Skeleton className="h-3 w-24" />
        </div>
        {Array.from({ length: columns - 2 }, (_, col) => (
          <Skeleton key={col} className={cn("h-3", CELL_WIDTHS[col % CELL_WIDTHS.length])} />
        ))}
        <Skeleton className="h-3 w-20" />
      </div>
      <ul className="divide-border divide-y">
        {Array.from({ length: rows }, (_, row) => (
          <li key={row} className="flex items-center gap-4 px-5 py-4 md:gap-6">
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className={cn("h-4", row % 2 ? "w-40" : "w-52", "max-w-full")} />
              <Skeleton className="h-3 w-28 max-w-full" />
            </div>
            {Array.from({ length: columns - 2 }, (_, col) => (
              <Skeleton
                key={col}
                className={cn("hidden h-4 md:block", CELL_WIDTHS[(row + col) % CELL_WIDTHS.length])}
              />
            ))}
            <Skeleton className="rounded-pill h-6 w-20 shrink-0" />
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function ChartSkeleton({ className }: { className?: string }) {
  return (
    <Card className={cn("flex flex-col gap-5 p-5 sm:p-6", className)}>
      <CardHeadingSkeleton />
      <Skeleton className="h-56 w-full sm:h-64" />
    </Card>
  );
}

export function FormSkeleton({ fields = 4, className }: { fields?: number; className?: string }) {
  return (
    <Card className={cn("flex flex-col gap-6 p-5 sm:p-6", className)}>
      <CardHeadingSkeleton />
      <div className="flex flex-col gap-5">
        {Array.from({ length: fields }, (_, i) => (
          <div key={i} className="flex flex-col gap-2">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-10 w-full" />
          </div>
        ))}
      </div>
      <Skeleton className="h-10 w-36 self-end" />
    </Card>
  );
}

export function FilterTabsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="rounded-control border-border bg-surface flex w-fit max-w-full gap-1 overflow-hidden border p-1">
      {Array.from({ length: count }, (_, i) => (
        <Skeleton key={i} className={cn("h-8 shrink-0", i === 0 ? "w-16" : "w-24")} />
      ))}
    </div>
  );
}

/** Inbox column of the messaging pages. */
export function InboxSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="flex h-full flex-col" role="status" aria-busy="true">
      <span className="sr-only">Chargement…</span>
      <div className="border-border border-b px-4 py-4">
        <Skeleton className="h-6 w-28" />
      </div>
      <div className="flex flex-col gap-1 p-2">
        {Array.from({ length: rows }, (_, i) => (
          <div key={i} className="flex items-center gap-3 px-2.5 py-2.5">
            <Skeleton className="size-9 rounded-full" />
            <div className="flex flex-1 flex-col gap-2">
              <Skeleton className={cn("h-3.5", CELL_WIDTHS[i % CELL_WIDTHS.length])} />
              <Skeleton className={cn("h-3", LINE_WIDTHS[(i + 2) % LINE_WIDTHS.length])} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Conversation pane of the messaging pages. */
export function ThreadSkeleton() {
  const bubbles = [
    { side: "start", width: "w-56" },
    { side: "start", width: "w-40" },
    { side: "end", width: "w-64" },
    { side: "start", width: "w-48" },
    { side: "end", width: "w-36" },
  ] as const;
  return (
    <div className="flex h-full flex-col" role="status" aria-busy="true">
      <span className="sr-only">Chargement…</span>
      <div className="border-border flex h-16 items-center gap-3 border-b px-5">
        <Skeleton className="size-9 rounded-full" />
        <Skeleton className="h-4 w-40" />
      </div>
      <div className="flex flex-1 flex-col justify-end gap-3 px-6 py-4">
        {bubbles.map((b, i) => (
          <Skeleton
            key={i}
            className={cn("h-10 max-w-[85%] rounded-2xl", b.width, b.side === "end" && "self-end")}
          />
        ))}
      </div>
      <div className="border-border border-t px-6 py-3">
        <Skeleton className="h-10 w-full" />
      </div>
    </div>
  );
}
