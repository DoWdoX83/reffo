import { Coins } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Commissions" };

export default async function CommissionsPage() {
  const t = await getTranslations("shell.nav");
  return <ComingSoon title={t("commissions")} icon={Coins} />;
}
