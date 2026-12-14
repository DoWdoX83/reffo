import { Badge, Card, CardHeader, CardTitle } from "@reffo/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DataTable, DefinitionList, PageHeader } from "@/components/page";
import { getUser } from "@/lib/api";
import { date, dateTime } from "@/lib/format";

export async function generateMetadata({
  params,
}: PageProps<"/users/[userId]">): Promise<Metadata> {
  const { userId } = await params;
  const { user } = await getUser(userId);
  return { title: user.fullName ?? user.email };
}

export default async function UserPage({ params }: PageProps<"/users/[userId]">) {
  const { userId } = await params;
  const [d, t, to] = await Promise.all([
    getUser(userId),
    getTranslations("admin.user"),
    getTranslations("admin.organization"),
  ]);
  const u = d.user;
  const yes = (v: boolean) => (
    <Badge tone={v ? "success" : "neutral"}>{v ? t("yes") : t("no")}</Badge>
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        back={{ href: "/users", label: t("back") }}
        title={
          <span className="flex flex-wrap items-center gap-3">
            {u.fullName ?? u.email}
            {u.adminRole && <Badge tone="accent">{t(`roles.${u.adminRole}`)}</Badge>}
          </span>
        }
        description={u.fullName ? u.email : undefined}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 p-5">
          <CardHeader className="p-0">
            <CardTitle>{t("account")}</CardTitle>
          </CardHeader>
          <DefinitionList
            items={[
              { label: t("createdAt"), value: dateTime(u.createdAt) },
              { label: t("lastSignIn"), value: dateTime(u.lastSignInAt) },
              {
                label: t("emailConfirmed"),
                value: u.emailConfirmedAt ? date(u.emailConfirmedAt) : yes(false),
              },
              { label: t("mfa"), value: yes(u.mfaEnabled) },
              { label: t("id"), value: <code className="font-mono text-xs">{u.id}</code> },
            ]}
          />
        </Card>
        <Card className="flex flex-col gap-4 p-5">
          <CardHeader className="p-0">
            <CardTitle>{t("payout.title")}</CardTitle>
          </CardHeader>
          {d.payoutAccount ? (
            <DefinitionList
              items={[
                {
                  label: t("payout.account"),
                  value: (
                    <code className="font-mono text-xs">{d.payoutAccount.stripeAccountId}</code>
                  ),
                },
                { label: t("payout.details"), value: yes(d.payoutAccount.detailsSubmitted) },
                { label: t("payout.transfers"), value: yes(d.payoutAccount.transfersActive) },
                { label: t("payout.payouts"), value: yes(d.payoutAccount.payoutsEnabled) },
                { label: t("payout.syncedAt"), value: dateTime(d.payoutAccount.syncedAt) },
              ]}
            />
          ) : (
            <p className="text-fg-muted text-sm">{t("payout.none")}</p>
          )}
        </Card>
      </div>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("organizations")}</h2>
        <DataTable
          empty={t("organizationsEmpty")}
          columns={[
            { label: t("columns.organization") },
            { label: t("columns.role") },
            { label: t("columns.since") },
          ]}
          rows={d.organizations.map((o) => ({
            key: o.id,
            href: `/organizations/${o.id}`,
            cells: [
              o.name,
              to.has(`roles.${o.role}`) ? to(`roles.${o.role}`) : o.role,
              date(o.createdAt),
            ],
          }))}
        />
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("partners")}</h2>
        <DataTable
          empty={t("partnersEmpty")}
          columns={[
            { label: t("columns.organization") },
            { label: t("columns.status") },
            { label: t("columns.since") },
          ]}
          rows={d.partnerRelationships.map((p) => ({
            key: p.partnerId,
            href: `/organizations/${p.organizationId}`,
            cells: [
              p.organizationName,
              <Badge key="s" tone={p.revokedAt ? "neutral" : "success"}>
                {p.revokedAt ? t("revoked") : p.partnerStatus}
              </Badge>,
              date(p.createdAt),
            ],
          }))}
        />
      </section>
    </div>
  );
}
