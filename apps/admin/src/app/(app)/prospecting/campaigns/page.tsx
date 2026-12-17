import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DataTable, PageHeader } from "@/components/page";
import { listProspectingCampaigns } from "@/lib/api";
import { date } from "@/lib/format";
import { CampaignBadge } from "../badges";
import { CampaignFormDialog } from "./campaign-form";

export const metadata: Metadata = { title: "Campagnes de prospection" };

export default async function CampaignsPage() {
  const [campaigns, t, tp] = await Promise.all([
    listProspectingCampaigns(),
    getTranslations("admin.prospecting.campaigns"),
    getTranslations("admin.prospecting"),
  ]);
  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={tp("tabs.campaigns")} description={t("description")} actions={<CampaignFormDialog />} />
      <DataTable
        empty={t("empty")}
        columns={[
          { label: t("columns.name") },
          { label: t("columns.status") },
          { label: t("columns.dates") },
          { label: t("columns.sent"), align: "right" },
          { label: t("columns.limits") },
        ]}
        rows={campaigns.map((c) => ({
          key: c.id,
          href: `/prospecting/campaigns/${c.id}`,
          cells: [
            <span key="n" className="flex flex-col">
              <span>{c.name}</span>
              <span className="text-fg-muted text-xs">{c.slug}</span>
            </span>,
            <CampaignBadge key="s" status={c.status} />,
            `${date(c.startsOn)} → ${date(c.endsOn)}`,
            c.sentCount,
            <span key="l" className="text-fg-muted">
              {t("limitsValue", { daily: c.dailyLimit, total: c.totalLimit })}
            </span>,
          ],
        }))}
      />
    </div>
  );
}
