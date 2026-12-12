import { Avatar, Button, Card, EmptyState } from "@reffo/ui";
import { Building2, Send } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { getMe, listDeals } from "@/lib/api";

export const metadata: Metadata = { title: "Entreprises" };

export default async function CompaniesPage() {
  const [me, deals, t] = await Promise.all([
    getMe(),
    listDeals(),
    getTranslations("partnerCompanies"),
  ]);
  const countFor = (partnerId: string) => deals.filter((d) => d.partnerId === partnerId).length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-fg-muted">{t("subtitle")}</p>
      </div>

      {me.partnerRelationships.length === 0 ? (
        <Card className="p-5">
          <EmptyState
            icon={Building2}
            title={t("emptyTitle")}
            description={t("emptyDescription", { email: me.email })}
            className="py-10"
          />
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {me.partnerRelationships.map((r) => (
            <Card key={r.partnerId} className="flex flex-col gap-4 p-5">
              <div className="flex items-center gap-3">
                <Avatar name={r.organizationName} />
                <div className="min-w-0">
                  <p className="truncate font-semibold">{r.organizationName}</p>
                  <p className="text-fg-muted text-sm">
                    {t("deals", { count: countFor(r.partnerId) })}
                  </p>
                </div>
              </div>
              <Button asChild variant="secondary" className="mt-auto">
                <Link href={`/deals/new?company=${r.partnerId}`}>
                  <Send aria-hidden="true" />
                  {t("submit")}
                </Link>
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
