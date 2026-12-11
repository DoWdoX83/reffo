import { ChartColumn } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Statistiques" };

export default async function AnalyticsPage() {
  const t = await getTranslations("shell.nav");
  return <ComingSoon title={t("analytics")} icon={ChartColumn} />;
}
