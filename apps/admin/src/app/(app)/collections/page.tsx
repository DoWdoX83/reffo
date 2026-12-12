import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CollectionBadge, DataTable, FilterTabs, PageHeader, Pagination } from "@/components/page";
import { listCollections } from "@/lib/api";
import { dateTime, money, month, pageParam } from "@/lib/format";

export const metadata: Metadata = { title: "Prélèvements" };

const STATUSES = ["processing", "succeeded", "failed"] as const;

export default async function CollectionsPage({ searchParams }: PageProps<"/collections">) {
  const params = await searchParams;
  const page = pageParam(params.page);
  const status = STATUSES.find((s) => s === params.status);
  const [{ data, meta }, t] = await Promise.all([
    listCollections(page, status),
    getTranslations("admin.collections"),
  ]);

  const href = (next: { page?: number; status?: string }) => {
    const q = new URLSearchParams();
    const s = "status" in next ? next.status : status;
    if (s) q.set("status", s);
    if (next.page && next.page > 1) q.set("page", String(next.page));
    const str = q.toString();
    return `/collections${str ? `?${str}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} />
      <FilterTabs
        label={t("filter")}
        current={status}
        href={(value) => href({ status: value })}
        options={[
          { value: undefined, label: t("all") },
          ...STATUSES.map((value) => ({ value, label: t(`status.${value}`) })),
        ]}
      />
      <DataTable
        empty={t("empty")}
        columns={[
          { label: t("columns.organization") },
          { label: t("columns.month") },
          { label: t("columns.status") },
          { label: t("columns.partners"), align: "right" },
          { label: t("columns.commissions"), align: "right" },
          { label: t("columns.fee"), align: "right" },
          { label: t("columns.total"), align: "right" },
          { label: t("columns.date") },
        ]}
        rows={data.map((c) => ({
          key: c.id,
          href: `/organizations/${c.organizationId}`,
          cells: [
            c.organizationName,
            <span key="m" className="capitalize">
              {month(c.periodMonth)}
            </span>,
            <span key="s" className="flex flex-col items-start gap-1">
              <CollectionBadge status={c.status} />
              {c.failureReason && <span className="text-danger-fg text-xs">{c.failureReason}</span>}
            </span>,
            c.partners,
            money(c.commissionsMinor, c.currency),
            money(c.feeMinor, c.currency),
            money(c.totalMinor, c.currency),
            <span key="d" className="text-fg-muted">
              {dateTime(c.settledAt ?? c.createdAt)}
            </span>,
          ],
        }))}
      />
      <Pagination meta={meta} href={(p) => href({ page: p })} />
    </div>
  );
}
