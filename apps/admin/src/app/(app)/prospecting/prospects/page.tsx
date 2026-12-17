import type { ProspectStatus } from "@reffo/types";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DataTable, FilterTabs, PageHeader, Pagination } from "@/components/page";
import { SearchForm } from "@/components/search-form";
import { listProspects } from "@/lib/api";
import { dateTime, pageParam, stringParam } from "@/lib/format";
import { ProspectBadge } from "../badges";

export const metadata: Metadata = { title: "Prospects" };

const STATUSES: ProspectStatus[] = [
  "manual_review",
  "qualified",
  "contacted",
  "enriched",
  "discovered",
  "rejected",
  "no_website",
  "excluded",
];
const SORTS = ["score", "status"] as const;
type Sort = (typeof SORTS)[number];

export default async function ProspectsPage({ searchParams }: PageProps<"/prospecting/prospects">) {
  const params = await searchParams;
  const page = pageParam(params.page);
  const status = STATUSES.find((s) => s === params.status);
  const search = stringParam(params.search);
  const sort = SORTS.find((s) => s === params.sort);
  const [{ data, meta }, t, tp] = await Promise.all([
    listProspects(page, status, search, undefined, sort),
    getTranslations("admin.prospecting.prospects"),
    getTranslations("admin.prospecting"),
  ]);

  const href = (next: { page?: number; status?: string; sort?: Sort }) => {
    const q = new URLSearchParams();
    const s = "status" in next ? next.status : status;
    const o = "sort" in next ? next.sort : sort;
    if (s) q.set("status", s);
    if (search) q.set("search", search);
    if (o) q.set("sort", o);
    if (next.page && next.page > 1) q.set("page", String(next.page));
    const str = q.toString();
    return `/prospecting/prospects${str ? `?${str}` : ""}`;
  };
  // Clicking the active column again restores the default order (latest activity first).
  const sortBy = (column: Sort) => ({ href: href({ sort: sort === column ? undefined : column }), active: sort === column });

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={tp("tabs.prospects")} description={t("description")} />
      <div className="flex flex-col gap-3">
        <SearchForm
          action="/prospecting/prospects"
          defaultValue={search}
          placeholder={t("search")}
          keep={{ status, sort }}
        />
        <FilterTabs
          label={t("filter")}
          current={status}
          href={(value) => href({ status: value })}
          options={[
            { value: undefined, label: t("all") },
            ...STATUSES.map((value) => ({ value, label: tp(`prospectStatus.${value}`) })),
          ]}
        />
      </div>
      <DataTable
        empty={t("empty")}
        columns={[
          { label: t("columns.company") },
          { label: t("columns.sector") },
          { label: t("columns.score"), align: "right", sort: sortBy("score") },
          { label: t("columns.status"), sort: sortBy("status") },
          { label: t("columns.lastAction") },
          { label: t("columns.date") },
        ]}
        rows={data.map((p) => ({
          key: p.id,
          href: `/prospecting/prospects/${p.id}`,
          cells: [
            <span key="n" className="flex flex-col">
              <span>{p.name}</span>
              <span className="text-fg-muted text-xs">{p.city ?? p.siren}</span>
            </span>,
            tp(`sectorShort.${p.sector}`),
            p.score ?? "—",
            <span key="s" className="flex flex-col items-start gap-1">
              <ProspectBadge status={p.status} />
              {p.statusReason && (
                <span className="text-fg-muted line-clamp-2 max-w-64 text-xs">{p.statusReason}</span>
              )}
            </span>,
            <span key="a" className="text-fg-muted text-xs">
              {p.lastAction ?? "—"}
            </span>,
            <span key="d" className="text-fg-muted">
              {dateTime(p.lastActionAt)}
            </span>,
          ],
        }))}
      />
      <Pagination meta={meta} href={(p) => href({ page: p })} />
    </div>
  );
}
