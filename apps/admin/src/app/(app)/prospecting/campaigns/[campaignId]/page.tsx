import { Alert, Card, CardTitle } from "@reffo/ui";
import type { OutreachEmailStatus } from "@reffo/types";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { DefinitionList, PageHeader } from "@/components/page";
import { getProspectingCampaign, getProspectingSettings } from "@/lib/api";
import { date } from "@/lib/format";
import { CampaignBadge } from "../../badges";
import { CampaignFormDialog } from "../campaign-form";
import { CampaignTransitions } from "./campaign-transitions";

export const metadata: Metadata = { title: "Campagne de prospection" };

const COUNTED: OutreachEmailStatus[] = [
  "draft",
  "to_review",
  "approved",
  "sending",
  "sent",
  "failed",
  "replied",
  "unsubscribed",
  "blocked",
  "rejected",
];

export default async function CampaignPage({ params }: PageProps<"/prospecting/campaigns/[campaignId]">) {
  const { campaignId } = await params;
  const [c, view, t, tp] = await Promise.all([
    getProspectingCampaign(campaignId),
    getProspectingSettings(),
    getTranslations("admin.prospecting.campaign"),
    getTranslations("admin.prospecting"),
  ]);
  const editable = ["draft", "simulation", "paused"].includes(c.status);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={c.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <CampaignBadge status={c.status} />
            <span className="text-fg-muted">{c.slug}</span>
          </span>
        }
        back={{ href: "/prospecting/campaigns", label: t("back") }}
        actions={
          <>
            {editable && <CampaignFormDialog campaign={c} />}
            <CampaignTransitions
              campaignId={c.id}
              status={c.status}
              activated={Boolean(c.activatedAt)}
              blockers={view.environment.liveSendingPossible ? [] : view.environment.blockers}
              hours={{ start: view.settings.sendStartHour, end: view.settings.sendEndHour }}
            />
          </>
        }
      />

      {c.stopReason && (
        <Alert tone={c.status === "paused" ? "warning" : "info"} title={t("stopReason")}>
          {c.stopReason}
        </Alert>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 p-5">
          <CardTitle>{t("configuration")}</CardTitle>
          <DefinitionList
            items={[
              {
                label: t("period"),
                value: t("periodValue", { start: date(c.startsOn), end: date(c.endsOn), days: c.workingDaysCount }),
              },
              {
                label: t("limits"),
                value: `${c.sentCount} / ${c.totalLimit} · ${tp("campaigns.limitsValue", { daily: c.dailyLimit, total: c.totalLimit })}`,
              },
              { label: t("quotas"), value: t("quotasValue", c.sectorQuotas) },
              { label: t("rampUp"), value: c.rampUp.join(" → ") },
              { label: t("variants"), value: c.variants.map((v) => tp(`variant.${v}`)).join(" · ") },
              { label: t("approval"), value: c.autoApprove ? t("auto") : t("manual") },
            ]}
          />
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <CardTitle>{t("counts")}</CardTitle>
          <ul className="grid grid-cols-2 gap-2 text-sm">
            {COUNTED.map((s) => (
              <li key={s}>
                <Link
                  href={`/prospecting/emails?status=${s}&campaignId=${c.id}`}
                  className="hover:bg-surface-muted rounded-control flex items-center justify-between px-2 py-1"
                >
                  <span className="text-fg-muted">{tp(`emailStatus.${s}`)}</span>
                  <span className="tabular font-medium">{c.counts[s] ?? 0}</span>
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <Card className="flex flex-col gap-3 overflow-hidden p-0">
        <div className="px-5 pt-5">
          <CardTitle>{t("results")}</CardTitle>
        </div>
        {c.sampleTooSmall && (
          <div className="px-5">
            <Alert tone="info">{t("sampleTooSmall")}</Alert>
          </div>
        )}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-fg-muted border-border border-b text-left text-xs">
                {(["variant", "sector", "sent", "replies", "unsubscribes", "visits", "signups", "trials", "subscriptions"] as const).map(
                  (k, i) => (
                    <th key={k} className={`py-2.5 font-medium ${i === 0 ? "pl-5" : "px-3"} ${i > 1 ? "text-right" : ""}`}>
                      {t(`resultColumns.${k}`)}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {c.results.map((r) => (
                <tr key={`${r.variant}-${r.sector}`} className="border-border border-b last:border-b-0">
                  <td className="py-3 pl-5 font-medium">{tp(`variant.${r.variant}`)}</td>
                  <td className="px-3 py-3">{tp(`sectorShort.${r.sector}`)}</td>
                  {[r.sent, r.replies, r.unsubscribes, r.visits, r.signups, r.trials, r.subscriptions].map((v, i) => (
                    <td key={i} className="tabular px-3 py-3 text-right last:pr-5">
                      {v}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
