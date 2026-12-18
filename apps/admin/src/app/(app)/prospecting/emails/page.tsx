import type { OutreachEmailStatus } from "@reffo/types";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DataTable, FilterTabs, PageHeader, Pagination } from "@/components/page";
import { listOutreachEmails } from "@/lib/api";
import { dateTime, pageParam, stringParam } from "@/lib/format";
import { EmailBadge } from "../badges";

export const metadata: Metadata = { title: "E-mails de prospection" };

const STATUSES: OutreachEmailStatus[] = [
  "to_review",
  "draft",
  "approved",
  "sent",
  "failed",
  "replied",
  "unsubscribed",
  "blocked",
  "rejected",
];

export default async function EmailsPage({ searchParams }: PageProps<"/prospecting/emails">) {
  const params = await searchParams;
  const page = pageParam(params.page);
  const status = STATUSES.find((s) => s === params.status);
  const campaignId = stringParam(params.campaignId);
  const [{ data, meta }, t, tp] = await Promise.all([
    listOutreachEmails(page, status, campaignId),
    getTranslations("admin.prospecting.emails"),
    getTranslations("admin.prospecting"),
  ]);

  const href = (next: { page?: number; status?: string }) => {
    const q = new URLSearchParams();
    const s = "status" in next ? next.status : status;
    if (s) q.set("status", s);
    if (campaignId) q.set("campaignId", campaignId);
    if (next.page && next.page > 1) q.set("page", String(next.page));
    const str = q.toString();
    return `/prospecting/emails${str ? `?${str}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={tp("tabs.emails")} description={t("description")} />
      <FilterTabs
        label={t("filter")}
        current={status}
        href={(value) => href({ status: value })}
        options={[
          { value: undefined, label: t("all") },
          ...STATUSES.map((value) => ({ value, label: tp(`emailStatus.${value}`) })),
        ]}
      />
      <DataTable
        empty={t("empty")}
        columns={[
          { label: t("columns.company") },
          { label: t("columns.recipient") },
          { label: t("columns.variant") },
          { label: t("columns.subject") },
          { label: t("columns.status") },
          { label: t("columns.date") },
        ]}
        rows={data.map((e) => ({
          key: e.id,
          href: `/prospecting/emails/${e.id}`,
          cells: [
            e.companyName ?? "—",
            <span key="r" className="text-fg-muted">
              {e.recipient ?? "—"}
            </span>,
            `${e.variant} · ${tp(`sectorShort.${e.sector}`)}`,
            <span key="s" className="line-clamp-1 max-w-72">
              {e.subject}
            </span>,
            <span key="st" className="flex flex-col items-start gap-1">
              <EmailBadge status={e.status} />
              {e.visitCount > 0 && (
                <span className="text-success-fg text-xs">{t("visited", { count: e.visitCount })}</span>
              )}
              {e.validationErrors.length > 0 && (
                <span className="text-warning-fg text-xs">{e.validationErrors.length} ⚠</span>
              )}
            </span>,
            <span key="d" className="text-fg-muted">
              {dateTime(e.sentAt ?? e.createdAt)}
            </span>,
          ],
        }))}
      />
      <Pagination meta={meta} href={(p) => href({ page: p })} />
    </div>
  );
}
