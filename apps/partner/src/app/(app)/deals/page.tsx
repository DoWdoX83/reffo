import { Button, Card, EmptyState } from "@reffo/ui";
import { BriefcaseBusiness, Send } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { DealsTable } from "@/components/deals-table";
import { getMe, listDeals } from "@/lib/api";

export const metadata: Metadata = { title: "Mes affaires" };

export default async function DealsPage() {
  const [me, deals, t] = await Promise.all([getMe(), listDeals(), getTranslations("partnerDeals")]);
  const hasCompanies = me.partnerRelationships.length > 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
          <p className="text-fg-muted">{t("subtitle")}</p>
        </div>
        {hasCompanies && (
          <Button asChild>
            <Link href="/deals/new">
              <Send aria-hidden="true" />
              {t("submit")}
            </Link>
          </Button>
        )}
      </div>

      <Card className="flex flex-col gap-4 p-5">
        {deals.length === 0 ? (
          <EmptyState
            icon={BriefcaseBusiness}
            title={t("emptyTitle")}
            description={t("emptyDescription")}
            className="py-10"
          />
        ) : (
          <>
            <p className="text-fg-muted text-sm">{t("count", { count: deals.length })}</p>
            <DealsTable
              deals={deals}
              showCompany={me.partnerRelationships.length > 1}
              className="-mb-5 max-h-[calc(100dvh-16rem)] border-t"
            />
          </>
        )}
      </Card>
    </div>
  );
}
