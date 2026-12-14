import { Avatar, Button, Card, EmptyState, cn } from "@reffo/ui";
import { Building2, FileText, Send } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { PendingInvitations } from "@/components/pending-invitations";
import { getMe, listDeals, listPendingInvitations } from "@/lib/api";

export const metadata: Metadata = { title: "Entreprises" };

export default async function CompaniesPage({ searchParams }: PageProps<"/companies">) {
  const [{ tab }, me, deals, invitations, t] = await Promise.all([
    searchParams,
    getMe(),
    listDeals(),
    listPendingInvitations(),
    getTranslations("partnerCompanies"),
  ]);
  const countFor = (partnerId: string) => deals.filter((d) => d.partnerId === partnerId).length;
  const showInvitations = tab === "invitations" && invitations.length > 0;

  const tabs = [
    { href: "/companies", label: t("tabs.companies"), count: null, active: !showInvitations },
    {
      href: "/companies?tab=invitations",
      label: t("tabs.invitations"),
      count: invitations.length,
      active: showInvitations,
    },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-fg-muted">{t("subtitle")}</p>
      </div>

      {invitations.length > 0 && (
        <nav className="border-border flex gap-1 border-b" aria-label={t("title")}>
          {tabs.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "-mb-px flex h-10 items-center gap-2 border-b-2 px-3 text-sm font-medium transition-colors",
                item.active
                  ? "border-primary text-fg"
                  : "text-fg-muted hover:text-fg border-transparent",
              )}
            >
              {item.label}
              {item.count !== null && (
                <span className="rounded-pill bg-primary-soft text-primary-fg-soft px-2 py-0.5 text-[11px] font-semibold">
                  {item.count}
                </span>
              )}
            </Link>
          ))}
        </nav>
      )}

      {showInvitations ? (
        <PendingInvitations invitations={invitations} />
      ) : me.partnerRelationships.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon={Building2}
            title={t("emptyTitle")}
            description={
              invitations.length > 0
                ? t("emptyWithInvitations")
                : t("emptyDescription", { email: me.email })
            }
            action={
              invitations.length > 0 ? (
                <Button asChild>
                  <Link href="/companies?tab=invitations">{t("seeInvitations")}</Link>
                </Button>
              ) : undefined
            }
            className="py-10"
          />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {me.partnerRelationships.map((r) => (
            <Card key={r.partnerId} className="flex flex-col gap-4 p-5">
              <div className="flex items-center gap-3">
                <Avatar name={r.organizationName} />
                <div className="min-w-0">
                  <Link
                    href={`/companies/${r.partnerId}`}
                    className="block truncate font-semibold hover:underline"
                  >
                    {r.organizationName}
                  </Link>
                  <p className="text-fg-muted text-sm">
                    {t("deals", { count: countFor(r.partnerId) })}
                  </p>
                </div>
              </div>
              <div className="mt-auto flex flex-wrap gap-2">
                <Button asChild variant="secondary" className="flex-1">
                  <Link href={`/companies/${r.partnerId}`}>
                    <FileText aria-hidden="true" />
                    {t("viewCompany")}
                  </Link>
                </Button>
                <Button asChild className="flex-1">
                  <Link href={`/deals/new?company=${r.partnerId}`}>
                    <Send aria-hidden="true" />
                    {t("submit")}
                  </Link>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
