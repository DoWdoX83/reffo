import { Card, CardHeader, CardTitle } from "@reffo/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { DefinitionList, PageHeader } from "@/components/page";
import { getProspect } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { EmailBadge, ProspectBadge } from "../../badges";
import { EraseProspectButton, ReviewProspectButtons } from "./prospect-actions";

export const metadata: Metadata = { title: "Prospect" };

const CRITERIA = [
  "partnerProgram",
  "paidReferrals",
  "recruitingPartners",
  "sectorMatch",
  "companySize",
  "verifiedEmail",
] as const;

export default async function ProspectPage({ params }: PageProps<"/prospecting/prospects/[companyId]">) {
  const { companyId } = await params;
  const [p, t, tp] = await Promise.all([
    getProspect(companyId),
    getTranslations("admin.prospecting.prospect"),
    getTranslations("admin.prospecting"),
  ]);
  const activity = (p.signals as { activity?: string | null } | null)?.activity;
  const hook = p.personalization?.hook;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={p.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <ProspectBadge status={p.status} />
            <span>{tp(`sector.${p.sector}`)}</span>
          </span>
        }
        back={{ href: "/prospecting/prospects", label: t("back") }}
        actions={
          <>
            {["manual_review", "rejected", "qualified"].includes(p.status) && (
              <ReviewProspectButtons companyId={p.id} status={p.status} />
            )}
            <EraseProspectButton companyId={p.id} />
          </>
        }
      />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 p-5">
          <CardTitle>{t("identity")}</CardTitle>
          <DefinitionList
            items={[
              { label: t("siren"), value: p.siren },
              { label: t("naf"), value: p.nafCode ?? "—" },
              { label: t("size"), value: p.sizeBracket ?? "—" },
              { label: t("establishments"), value: p.establishments ?? "—" },
              {
                label: t("address"),
                value: [p.address, p.postalCode, p.city].filter(Boolean).join(" ") || "—",
              },
              {
                label: t("website"),
                value: p.websiteUrl ? (
                  <a href={p.websiteUrl} target="_blank" rel="noreferrer noopener" className="text-primary-fg-soft underline">
                    {p.websiteUrl}
                  </a>
                ) : (
                  "—"
                ),
              },
              { label: t("statusReason"), value: p.statusReason ?? "—" },
            ]}
          />
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <div className="flex items-center justify-between">
            <CardTitle>{t("score")}</CardTitle>
            <span className="tabular text-2xl font-semibold">{p.score ?? "—"}/100</span>
          </div>
          {p.scoreBreakdown && (
            <DefinitionList
              items={CRITERIA.map((c) => ({ label: t(`breakdown.${c}`), value: p.scoreBreakdown?.[c] ?? 0 }))}
            />
          )}
          {p.scoreJustification && (
            <div className="flex flex-col gap-1">
              <p className="text-fg-muted text-sm">{t("justification")}</p>
              <p className="text-sm whitespace-pre-line">{p.scoreJustification}</p>
            </div>
          )}
          {activity && <p className="text-fg-muted text-sm">{activity}</p>}
          {hook && (
            <div className="flex flex-col gap-1">
              <p className="text-fg-muted text-sm">{t("hook")}</p>
              <p className="text-sm">{hook}</p>
            </div>
          )}
        </Card>
      </div>

      <Card className="flex flex-col gap-3 p-5">
        <CardTitle>{t("sources")}</CardTitle>
        {p.sources.length === 0 ? (
          <p className="text-fg-muted text-sm">{t("noSources")}</p>
        ) : (
          <ul className="divide-border divide-y text-sm">
            {p.sources.map((s) => (
              <li key={s.id} className="flex flex-col gap-1 py-2">
                <span className="text-fg-muted text-xs">
                  {s.kind} · {s.provider}
                  {s.signal ? ` · ${s.signal}` : ""} · {dateTime(s.fetchedAt)}
                </span>
                {s.excerpt && <span>« {s.excerpt} »</span>}
                <a href={s.url} target="_blank" rel="noreferrer noopener" className="text-primary-fg-soft w-fit break-all underline">
                  {s.url}
                </a>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3 p-5">
          <CardTitle>{t("contacts")}</CardTitle>
          {p.contacts.length === 0 ? (
            <p className="text-fg-muted text-sm">{t("noContacts")}</p>
          ) : (
            <ul className="flex flex-col gap-2 text-sm">
              {p.contacts.map((c) => (
                <li key={c.id} className="flex flex-col">
                  <span className="font-medium">{c.email}</span>
                  <span className="text-fg-muted text-xs">
                    {c.kind} · {c.mxVerified ? t("mx") : "MX ?"} · {c.domainMatch ? t("domainMatch") : "—"}
                  </span>
                  <a href={c.sourceUrl} target="_blank" rel="noreferrer noopener" className="text-primary-fg-soft w-fit text-xs break-all underline">
                    {c.sourceUrl}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="flex flex-col gap-3 p-5">
          <CardTitle>{t("qualifications")}</CardTitle>
          <ul className="flex flex-col gap-3 text-sm">
            {p.qualifications.map((q) => (
              <li key={q.id} className="flex flex-col gap-0.5">
                <span className="font-medium">
                  {q.score}/100 · {q.decision} · {q.model ?? "règles"}
                </span>
                <span className="text-fg-muted text-xs">{dateTime(q.createdAt)}</span>
                {q.reasons.length > 0 && <span className="text-fg-muted text-xs">{q.reasons.join(" · ")}</span>}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      {p.emails.length > 0 && (
        <Card className="flex flex-col gap-3 p-5">
          <CardHeader className="p-0">
            <CardTitle>{t("emails")}</CardTitle>
          </CardHeader>
          <ul className="flex flex-col gap-2 text-sm">
            {p.emails.map((e) => (
              <li key={e.id} className="flex flex-wrap items-center gap-2">
                <EmailBadge status={e.status} />
                <Link href={`/prospecting/emails/${e.id}`} className="font-medium hover:underline">
                  {e.subject}
                </Link>
                <span className="text-fg-muted text-xs">
                  {e.variant} · {dateTime(e.sentAt ?? e.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
