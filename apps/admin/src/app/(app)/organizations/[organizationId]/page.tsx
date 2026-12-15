import { Badge, Card, CardHeader, CardTitle, StatCard } from "@reffo/ui";
import { BriefcaseBusiness, Coins, Handshake, Wallet } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import {
  AccessBadge,
  CollectionBadge,
  DataTable,
  DefinitionList,
  PageHeader,
} from "@/components/page";
import { getOrganization, getSettings } from "@/lib/api";
import { date, dateTime, money, month } from "@/lib/format";
import {
  FreeTierButton,
  GrantLicenseButton,
  RevokeOverrideButton,
  StatusButton,
} from "./organization-actions";

export async function generateMetadata({
  params,
}: PageProps<"/organizations/[organizationId]">): Promise<Metadata> {
  const { organizationId } = await params;
  const detail = await getOrganization(organizationId);
  return { title: detail.organization.name };
}

export default async function OrganizationPage({
  params,
}: PageProps<"/organizations/[organizationId]">) {
  const { organizationId } = await params;
  const [d, settings, t] = await Promise.all([
    getOrganization(organizationId),
    getSettings(),
    getTranslations("admin.organization"),
  ]);
  const org = d.organization;
  const canWrite = settings.myRole === "super_admin";
  const now = Date.now();

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: "/organizations", label: t("back") }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {org.name}
            <AccessBadge access={d.entitlements.access} />
          </span>
        }
        description={`${org.slug} · ${t("createdOn", { date: date(org.createdAt) })}`}
        actions={
          canWrite && (
            <>
              {!d.subscription?.stripeSubscriptionId && (
                <FreeTierButton
                  organizationId={org.id}
                  endsAt={d.entitlements.freeTier ? d.entitlements.trialEndsAt : null}
                />
              )}
              <GrantLicenseButton organizationId={org.id} />
              <StatusButton organizationId={org.id} status={org.status} />
            </>
          )
        }
      />

      {org.status === "suspended" && (
        <Card className="border-danger/30 bg-danger-soft/40 p-4 text-sm">
          {t("suspendedNotice", {
            date: dateTime(org.suspendedAt),
            reason: org.suspendedReason ?? "—",
          })}
        </Card>
      )}

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard label={t("stats.partners")} value={d.stats.partners} icon={Handshake} />
        <StatCard
          label={t("stats.deals")}
          value={d.stats.deals}
          icon={BriefcaseBusiness}
          hint={t("stats.signed", { count: d.stats.signed })}
        />
        <StatCard
          label={t("stats.revenue")}
          value={money(d.stats.signedRevenueMinor, org.currency)}
          icon={Coins}
        />
        <StatCard
          label={t("stats.commissionsPaid")}
          value={money(d.stats.commissionsPaidMinor, org.currency)}
          icon={Wallet}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 p-5">
          <CardHeader className="p-0">
            <CardTitle>{t("info.title")}</CardTitle>
          </CardHeader>
          <DefinitionList
            items={[
              { label: t("info.owner"), value: org.ownerEmail ?? "—" },
              { label: t("info.industry"), value: org.industry ?? "—" },
              { label: t("info.country"), value: `${org.country ?? "—"} · ${org.currency}` },
              {
                label: t("info.payoutMode"),
                value: org.payoutMode ? t(`payoutModes.${org.payoutMode}`) : t("payoutModes.none"),
              },
              ...(org.payoutMode === "stripe_connect"
                ? [
                    {
                      label: t("info.collectionDay"),
                      value: t("info.day", { day: org.collectionDay }),
                    },
                    {
                      label: t("info.mandate"),
                      value: d.mandate
                        ? `${d.mandate.bankName ?? ""} •••• ${d.mandate.bankLast4 ?? ""}`
                        : t("info.noMandate"),
                    },
                  ]
                : []),
              { label: t("info.id"), value: <code className="font-mono text-xs">{org.id}</code> },
            ]}
          />
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <CardHeader className="p-0">
            <CardTitle>{t("subscription.title")}</CardTitle>
          </CardHeader>
          <DefinitionList
            items={[
              {
                label: t("subscription.access"),
                value: t.has(`reasons.${d.entitlements.reason}`)
                  ? t(`reasons.${d.entitlements.reason}`)
                  : d.entitlements.reason,
              },
              ...(d.entitlements.trialEndsAt &&
              ["trialing", "trial_expired"].includes(d.entitlements.reason)
                ? [
                    {
                      label:
                        d.entitlements.freeTier || d.entitlements.reason === "trial_expired"
                          ? t("freeTier.until")
                          : t("subscription.trialUntil"),
                      value: date(d.entitlements.trialEndsAt),
                    },
                  ]
                : []),
              ...(d.subscription
                ? [
                    {
                      label: t("subscription.status"),
                      value: <Badge>{d.subscription.status}</Badge>,
                    },
                    {
                      label: t("subscription.plan"),
                      value: `${d.subscription.planId}${d.subscription.interval ? ` · ${t(`subscription.intervals.${d.subscription.interval}`)}` : ""}`,
                    },
                    {
                      label: t("subscription.periodEnd"),
                      value: `${date(d.subscription.currentPeriodEnd)}${d.subscription.cancelAtPeriodEnd ? ` · ${t("subscription.cancels")}` : ""}`,
                    },
                    {
                      label: t("subscription.stripe"),
                      value: (
                        <code className="font-mono text-xs">
                          {d.subscription.stripeCustomerId ?? "—"}
                        </code>
                      ),
                    },
                  ]
                : [{ label: t("subscription.status"), value: t("subscription.none") }]),
            ]}
          />
          {d.overrides.length > 0 && (
            <div className="flex flex-col gap-2">
              <h3 className="text-sm font-semibold">{t("overrides.title")}</h3>
              <ul className="divide-border border-border rounded-control flex flex-col divide-y border">
                {d.overrides.map((o) => {
                  const active =
                    !o.revokedAt && (o.endsAt === null || new Date(o.endsAt).getTime() > now);
                  return (
                    <li
                      key={o.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                    >
                      <div className="flex min-w-0 flex-col">
                        <span className="font-medium">
                          {t(`overrides.kinds.${o.kind}`)} ·{" "}
                          {o.endsAt
                            ? t("overrides.until", { date: date(o.endsAt) })
                            : t("overrides.lifetime")}
                        </span>
                        <span className="text-fg-muted truncate text-xs">
                          {o.reason ?? "—"}
                          {o.createdByEmail ? ` · ${o.createdByEmail}` : ""}
                        </span>
                      </div>
                      {active ? (
                        canWrite ? (
                          <RevokeOverrideButton overrideId={o.id} />
                        ) : (
                          <Badge tone="success">{t("overrides.active")}</Badge>
                        )
                      ) : (
                        <Badge>
                          {o.revokedAt ? t("overrides.revoked") : t("overrides.expired")}
                        </Badge>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Card>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("members.title")}</h2>
        <DataTable
          empty={t("members.empty")}
          columns={[
            { label: t("members.user") },
            { label: t("members.role") },
            { label: t("members.status") },
            { label: t("members.since") },
          ]}
          rows={d.members.map((m) => ({
            key: m.userId,
            href: `/users/${m.userId}`,
            cells: [
              <span key="u" className="flex flex-col">
                {m.fullName ?? m.email}
                {m.fullName && <span className="text-fg-muted text-xs font-normal">{m.email}</span>}
              </span>,
              t.has(`roles.${m.role}`) ? t(`roles.${m.role}`) : m.role,
              <Badge key="s" tone={m.status === "active" ? "success" : "warning"}>
                {t(`members.statuses.${m.status}`)}
              </Badge>,
              date(m.createdAt),
            ],
          }))}
        />
      </section>

      {d.collections.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-semibold">{t("collections")}</h2>
          <DataTable
            empty=""
            columns={[
              { label: t("collectionColumns.month") },
              { label: t("collectionColumns.status") },
              { label: t("collectionColumns.commissions"), align: "right" },
              { label: t("collectionColumns.fee"), align: "right" },
              { label: t("collectionColumns.total"), align: "right" },
            ]}
            rows={d.collections.map((c) => ({
              key: c.id,
              cells: [
                <span key="m" className="capitalize">
                  {month(c.periodMonth)}
                </span>,
                <CollectionBadge key="s" status={c.status} />,
                money(c.commissionsMinor, org.currency),
                money(c.feeMinor, org.currency),
                money(c.totalMinor, org.currency),
              ],
            }))}
          />
        </section>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("audit.title")}</h2>
        <Card className="p-0">
          {d.audit.length === 0 ? (
            <p className="text-fg-muted px-5 py-8 text-center text-sm">{t("audit.empty")}</p>
          ) : (
            <ul className="divide-border flex flex-col divide-y">
              {d.audit.map((a) => (
                <li
                  key={a.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 px-5 py-3 text-sm"
                >
                  <div className="flex min-w-0 flex-col">
                    <code className="font-mono text-xs">{a.action}</code>
                    <span className="text-fg-muted text-xs">
                      {a.actorEmail ?? t(`audit.actors.${a.actorType}`)}
                      {a.actorType === "platform_admin" && ` · ${t("audit.actors.platform_admin")}`}
                    </span>
                  </div>
                  <span className="text-fg-muted text-xs">{dateTime(a.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>
    </div>
  );
}
