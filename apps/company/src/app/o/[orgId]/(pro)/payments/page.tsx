import { CreditCard } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Paiements" };

export default async function PaymentsPage() {
  const t = await getTranslations("shell.nav");
  return <ComingSoon title={t("payments")} icon={CreditCard} />;
}
