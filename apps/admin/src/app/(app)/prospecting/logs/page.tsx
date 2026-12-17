import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DataTable, PageHeader, Pagination } from "@/components/page";
import { listProspectingRuns } from "@/lib/api";
import { dateTime, pageParam } from "@/lib/format";
import { RunBadge } from "../badges";

export const metadata: Metadata = { title: "Journal de la prospection" };

function summarize(summary: Record<string, unknown>) {
  return Object.entries(summary)
    .filter(([, v]) => v !== null && v !== undefined && v !== false && v !== 0)
    .map(([k, v]) => `${k}: ${typeof v === "object" ? JSON.stringify(v) : String(v)}`)
    .join(" · ");
}

export default async function LogsPage({ searchParams }: PageProps<"/prospecting/logs">) {
  const params = await searchParams;
  const page = pageParam(params.page);
  const [{ data, meta }, t, tp] = await Promise.all([
    listProspectingRuns(page),
    getTranslations("admin.prospecting.logs"),
    getTranslations("admin.prospecting"),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={tp("tabs.logs")} description={t("description")} />
      <DataTable
        empty={t("empty")}
        columns={[
          { label: t("columns.started") },
          { label: t("columns.status") },
          { label: t("columns.duration"), align: "right" },
          { label: t("columns.summary") },
        ]}
        rows={data.map((r) => ({
          key: r.id,
          cells: [
            dateTime(r.startedAt),
            <RunBadge key="s" status={r.status} />,
            r.finishedAt ? `${Math.round((Date.parse(r.finishedAt) - Date.parse(r.startedAt)) / 1000)} s` : "—",
            <span key="m" className="text-fg-muted block max-w-xl text-xs break-words">
              {r.error ? <span className="text-danger-fg">{r.error} · </span> : null}
              {summarize(r.summary) || "—"}
            </span>,
          ],
        }))}
      />
      <Pagination meta={meta} href={(p) => `/prospecting/logs${p > 1 ? `?page=${p}` : ""}`} />
    </div>
  );
}
