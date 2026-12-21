"use client";

import { Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, StatCard } from "@reffo/ui";
import type { ProspectingOverview } from "@reffo/types";
import { MousePointerClick } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ReactNode } from "react";
import { dateTime } from "@/lib/format";

type Row = { key: string; href: string; name: string; meta: string; detail: string };

function FunnelCard({
  label,
  value,
  icon,
  description,
  rows,
  empty,
  note,
}: {
  label: string;
  value: number;
  icon?: typeof MousePointerClick;
  description: string;
  rows: Row[];
  empty: string;
  note?: ReactNode;
}) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <button
          type="button"
          className="rounded-card focus-visible:ring-brand/15 text-left transition-shadow hover:shadow-md focus-visible:ring-4 focus-visible:outline-none"
        >
          <StatCard label={label} value={value} icon={icon} className="h-full" />
        </button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <DialogBody className="pb-5">
          {rows.length === 0 ? (
            <p className="text-fg-muted py-4 text-sm">{empty}</p>
          ) : (
            <ul className="divide-border flex flex-col divide-y">
              {rows.map((r) => (
                <li key={r.key}>
                  <Link href={r.href} className="hover:bg-surface-muted -mx-2 flex flex-col gap-0.5 rounded-md px-2 py-2.5">
                    <span className="flex items-center justify-between gap-3">
                      <span className="truncate text-sm font-medium">{r.name}</span>
                      <span className="text-fg-muted shrink-0 text-xs">{r.meta}</span>
                    </span>
                    <span className="text-fg-muted text-xs">{r.detail}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {note && <p className="text-fg-muted mt-3 text-xs">{note}</p>}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}

export function FunnelCards({ funnel, details }: { funnel: ProspectingOverview["funnel"]; details: ProspectingOverview["funnelDetails"] }) {
  const t = useTranslations("admin.prospecting.overview");
  const tp = useTranslations("admin.prospecting");
  const segment = (variant: string | null, sector: string | null) =>
    [variant, sector ? tp(`sectorShort.${sector}`) : null].filter(Boolean).join(" · ");

  const tracked = details.visitors.reduce((sum, v) => sum + v.visitCount, 0);
  const anonymous = Math.max(0, funnel.visits - tracked);
  const signupRow = (s: ProspectingOverview["funnelDetails"]["signups"][number], at: string | null): Row => ({
    key: s.organizationId,
    href: `/organizations/${s.organizationId}`,
    name: s.organizationName ?? "—",
    meta: segment(s.variant, s.sector),
    detail: dateTime(at),
  });

  return (
    <>
      <FunnelCard
        label={t("visits")}
        value={funnel.visits}
        icon={MousePointerClick}
        description={t("visitsDescription")}
        empty={t("visitsEmpty")}
        rows={details.visitors.map((v) => ({
          key: v.emailId,
          href: `/prospecting/emails/${v.emailId}`,
          name: v.companyName ?? "—",
          meta: segment(v.variant, v.sector),
          detail: t("visitsDetail", { count: v.visitCount, last: dateTime(v.lastVisitAt) }),
        }))}
        note={anonymous > 0 ? t("visitsAnonymous", { count: anonymous }) : undefined}
      />
      <FunnelCard
        label={t("signups")}
        value={funnel.signups}
        description={t("signupsDescription")}
        empty={t("signupsEmpty")}
        rows={details.signups.map((s) => signupRow(s, s.signedUpAt))}
      />
      <FunnelCard
        label={t("trials")}
        value={funnel.trials}
        description={t("trialsDescription")}
        empty={t("trialsEmpty")}
        rows={details.signups.filter((s) => s.trialStartedAt).map((s) => signupRow(s, s.trialStartedAt))}
      />
    </>
  );
}
