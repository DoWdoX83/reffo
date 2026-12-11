import { BriefcaseBusiness } from "lucide-react";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Affaires" };

export default async function DealsPage() {
  const t = await getTranslations("shell.nav");
  return <ComingSoon title={t("deals")} icon={BriefcaseBusiness} />;
}
