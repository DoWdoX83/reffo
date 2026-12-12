import { Card } from "@reffo/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { getMe, listDealTypes } from "@/lib/api";
import { SubmitDealForm } from "./submit-deal-form";

export const metadata: Metadata = { title: "Transmettre une affaire" };

export default async function NewDealPage({ searchParams }: PageProps<"/deals/new">) {
  const [{ company }, me, t] = await Promise.all([
    searchParams,
    getMe(),
    getTranslations("partnerDeals.new"),
  ]);
  if (me.partnerRelationships.length === 0) redirect("/");

  const companies = await Promise.all(
    me.partnerRelationships.map(async (r) => ({
      partnerId: r.partnerId,
      name: r.organizationName,
      dealTypes: await listDealTypes(r.partnerId),
    })),
  );
  const initial = companies.find((c) => c.partnerId === company)?.partnerId;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-fg-muted">{t("subtitle")}</p>
      </div>
      <Card className="p-5 sm:p-6">
        <SubmitDealForm companies={companies} initialPartnerId={initial} />
      </Card>
    </div>
  );
}
