import { Badge, type BadgeTone } from "@reffo/ui";
import type { CampaignStatus, OutreachEmailStatus, ProspectStatus, ProspectingJobRun } from "@reffo/types";
import { getTranslations } from "next-intl/server";

const PROSPECT: Record<ProspectStatus, BadgeTone> = {
  discovered: "neutral",
  no_website: "neutral",
  enriched: "info",
  qualified: "success",
  manual_review: "warning",
  rejected: "neutral",
  contacted: "accent",
  excluded: "neutral",
};

const EMAIL: Record<OutreachEmailStatus, BadgeTone> = {
  draft: "neutral",
  to_review: "warning",
  approved: "info",
  scheduled: "info",
  sending: "info",
  sent: "success",
  failed: "danger",
  replied: "accent",
  unsubscribed: "neutral",
  blocked: "neutral",
  rejected: "neutral",
};

const CAMPAIGN: Record<CampaignStatus, BadgeTone> = {
  draft: "neutral",
  simulation: "info",
  running: "success",
  paused: "warning",
  completed: "neutral",
  stopped: "danger",
};

const RUN: Record<ProspectingJobRun["status"], BadgeTone> = {
  running: "info",
  succeeded: "success",
  failed: "danger",
  skipped: "neutral",
  abandoned: "warning",
};

export async function ProspectBadge({ status }: { status: ProspectStatus }) {
  const t = await getTranslations("admin.prospecting.prospectStatus");
  return <Badge tone={PROSPECT[status]}>{t(status)}</Badge>;
}

export async function EmailBadge({ status }: { status: OutreachEmailStatus }) {
  const t = await getTranslations("admin.prospecting.emailStatus");
  return <Badge tone={EMAIL[status]}>{t(status)}</Badge>;
}

export async function CampaignBadge({ status }: { status: CampaignStatus }) {
  const t = await getTranslations("admin.prospecting.campaignStatus");
  return (
    <Badge tone={CAMPAIGN[status]} dot={status === "running"}>
      {t(status)}
    </Badge>
  );
}

export async function RunBadge({ status }: { status: ProspectingJobRun["status"] }) {
  const t = await getTranslations("admin.prospecting.runStatus");
  return <Badge tone={RUN[status]}>{t(status)}</Badge>;
}
