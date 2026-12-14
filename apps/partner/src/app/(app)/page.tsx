import { Card, CardTitle, EmptyState } from "@reffo/ui";
import { ArrowRight, BadgeCheck, BriefcaseBusiness, Hourglass, Send, Users } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { DealsTable } from "@/components/deals-table";
import { KpiCard } from "@/components/kpi-card";
import { NewDealButton } from "@/components/new-deal-button";
import { InvitationDialog } from "@/components/invitation-dialog";
import { PendingInvitations } from "@/components/pending-invitations";
import { getInvitationPreview, getMe, listDeals, listPendingInvitations } from "@/lib/api";

export const metadata: Metadata = { title: "Accueil" };

export default async function PartnerHome({ searchParams }: PageProps<"/">) {
  const { invitation: token } = await searchParams;
  const [me, deals, invitations, preview, t] = await Promise.all([
    getMe(),
    listDeals(),
    listPendingInvitations(),
    typeof token === "string" ? getInvitationPreview(token) : null,
    getTranslations("partnerHome"),
  ]);
  const invitationToOpen =
    typeof token === "string" &&
    preview?.kind === "partner" &&
    preview.status === "pending" &&
    preview.forCurrentUser &&
    preview.invitationId
      ? { invitationId: preview.invitationId, preview }
      : null;
  const firstName = me.fullName?.split(" ")[0];
  const hasCompanies = me.partnerRelationships.length > 0;
  const inProgress = deals.filter(
    (d) => d.stageCategory === "new" || d.stageCategory === "in_progress",
  );
  const signed = deals.filter((d) => d.stageCategory === "won" || d.stageCategory === "completed");

  return (
    <div className="flex flex-col gap-6">
      {invitationToOpen && (
        <InvitationDialog
          invitationId={invitationToOpen.invitationId}
          preview={invitationToOpen.preview}
        />
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">
            {firstName ? t("greeting", { name: firstName }) : t("greetingFallback")}
          </h1>
          <p className="text-fg-muted">{t("subtitle")}</p>
        </div>
        {hasCompanies && (
          <NewDealButton>
            <Send aria-hidden="true" />
            {t("submitDeal")}
          </NewDealButton>
        )}
      </div>

      {invitations.length > 0 && <PendingInvitations invitations={invitations} />}

      {!hasCompanies && invitations.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon={Users}
            title={t("noCompany.title")}
            description={t("noCompany.description", { email: me.email })}
            className="py-10"
          />
        </Card>
      ) : (
        hasCompanies && (
          <>
            <div className="grid grid-cols-3 gap-2 sm:gap-4">
              <KpiCard label={t("kpi.submitted")} icon={BriefcaseBusiness} value={deals.length} />
              <KpiCard label={t("kpi.inProgress")} icon={Hourglass} value={inProgress.length} />
              <KpiCard
                label={t("kpi.signed")}
                icon={BadgeCheck}
                tone="accent"
                value={signed.length}
              />
            </div>

            <Card className="flex flex-col gap-4 p-5">
              <div className="flex items-center justify-between gap-3">
                <CardTitle>{t("recent.title")}</CardTitle>
                {deals.length > 0 && (
                  <Link
                    href="/deals"
                    className="text-primary-fg-soft inline-flex items-center gap-1 text-sm font-medium hover:underline"
                  >
                    {t("recent.seeAll")}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                )}
              </div>
              {deals.length === 0 ? (
                <EmptyState
                  icon={BriefcaseBusiness}
                  title={t("recent.emptyTitle")}
                  description={t("recent.emptyDescription")}
                  action={<NewDealButton variant="secondary">{t("submitDeal")}</NewDealButton>}
                  className="py-8"
                />
              ) : (
                <DealsTable
                  deals={deals.slice(0, 8)}
                  showCompany={me.partnerRelationships.length > 1}
                />
              )}
            </Card>
          </>
        )
      )}
    </div>
  );
}
