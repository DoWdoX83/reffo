import { Badge, Card, cn, type BadgeTone } from "@reffo/ui";
import type { AdminAccess, PaginationMeta } from "@reffo/types";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";

export function PageHeader({
  title,
  description,
  back,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3">
      {back && (
        <Link
          href={back.href}
          className="text-fg-muted hover:text-fg flex w-fit items-center gap-1 text-sm"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          {back.label}
        </Link>
      )}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="text-fg-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}

/** Rows link through `href`; the whole row is clickable via a stretched link. */
export function DataTable({
  columns,
  rows,
  empty,
}: {
  columns: { label: string; align?: "right" }[];
  rows: { key: string; href?: string; cells: ReactNode[] }[];
  empty: string;
}) {
  return (
    <Card className="overflow-hidden p-0">
      {rows.length === 0 ? (
        <p className="text-fg-muted px-5 py-12 text-center text-sm">{empty}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-fg-muted border-border border-b text-left text-xs">
                {columns.map((c, i) => (
                  <th
                    key={c.label}
                    className={cn(
                      "px-3 py-2.5 font-medium",
                      i === 0 && "pl-5",
                      i === columns.length - 1 && "pr-5",
                      c.align === "right" && "text-right",
                    )}
                  >
                    {c.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr
                  key={row.key}
                  className={cn(
                    "border-border border-b last:border-b-0",
                    row.href && "hover:bg-surface-muted/60 relative transition-colors",
                  )}
                >
                  {row.cells.map((cell, i) => (
                    <td
                      key={i}
                      className={cn(
                        "px-3 py-3",
                        i === 0 && "pl-5",
                        i === row.cells.length - 1 && "pr-5",
                        columns[i]?.align === "right" && "tabular text-right",
                      )}
                    >
                      {i === 0 && row.href ? (
                        <Link href={row.href} className="font-medium after:absolute after:inset-0">
                          {cell}
                        </Link>
                      ) : (
                        cell
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}

export async function Pagination({
  meta,
  href,
}: {
  meta: PaginationMeta;
  href: (page: number) => string;
}) {
  if (meta.pageCount <= 1) return null;
  const t = await getTranslations("admin.common");
  const link = (page: number, label: string, icon: ReactNode, disabled: boolean) =>
    disabled ? (
      <span className="text-fg-subtle flex items-center gap-1 px-2 py-1">
        {icon}
        {label}
      </span>
    ) : (
      <Link
        href={href(page)}
        className="hover:bg-surface-muted rounded-control flex items-center gap-1 px-2 py-1"
      >
        {icon}
        {label}
      </Link>
    );
  return (
    <nav className="flex items-center justify-between text-sm" aria-label={t("pagination")}>
      <span className="text-fg-muted">
        {t("pageOf", { page: meta.page, count: meta.pageCount, total: meta.total })}
      </span>
      <div className="flex gap-1">
        {link(
          meta.page - 1,
          t("previous"),
          <ChevronLeft className="size-4" aria-hidden="true" />,
          meta.page <= 1,
        )}
        {link(
          meta.page + 1,
          t("next"),
          <ChevronRight className="size-4" aria-hidden="true" />,
          meta.page >= meta.pageCount,
        )}
      </div>
    </nav>
  );
}

/** Pill links to filter a list through a search param. */
export function FilterTabs({
  label,
  options,
  current,
  href,
}: {
  label: string;
  options: { value: string | undefined; label: string }[];
  current: string | undefined;
  href: (value: string | undefined) => string;
}) {
  return (
    <nav
      aria-label={label}
      className="rounded-control border-border bg-surface flex w-fit gap-0.5 border p-1"
    >
      {options.map((o) => (
        <Link
          key={o.value ?? "all"}
          href={href(o.value)}
          aria-current={o.value === current ? "page" : undefined}
          scroll={false}
          className={cn(
            "rounded-[0.5rem] px-3 py-1.5 text-sm font-medium transition-colors",
            o.value === current
              ? "bg-surface-muted text-fg"
              : "text-fg-muted hover:text-fg hover:bg-surface-muted/60",
          )}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}

const ACCESS_TONES: Record<AdminAccess, BadgeTone> = {
  full: "success",
  read_only: "warning",
  suspended: "danger",
};

export async function AccessBadge({ access }: { access: AdminAccess }) {
  const t = await getTranslations("admin.access");
  return (
    <Badge tone={ACCESS_TONES[access]} dot>
      {t(access)}
    </Badge>
  );
}

const COLLECTION_TONES: Record<string, BadgeTone> = {
  processing: "info",
  succeeded: "success",
  failed: "danger",
};

export async function CollectionBadge({ status }: { status: string }) {
  const t = await getTranslations("admin.collections.status");
  return (
    <Badge tone={COLLECTION_TONES[status] ?? "neutral"}>{t.has(status) ? t(status) : status}</Badge>
  );
}

export function DefinitionList({ items }: { items: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-[minmax(0,12rem)_minmax(0,1fr)]">
      {items.map((item) => (
        <div key={item.label} className="contents">
          <dt className="text-fg-muted">{item.label}</dt>
          <dd className="min-w-0 break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
