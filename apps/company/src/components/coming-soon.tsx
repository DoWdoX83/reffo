import { Card, EmptyState } from "@reffo/ui";
import type { LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";

export async function ComingSoon({ title, icon }: { title: string; icon: LucideIcon }) {
  const t = await getTranslations("comingSoon");
  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{title}</h1>
      <Card>
        <EmptyState icon={icon} title={t("title")} description={t("description")} />
      </Card>
    </div>
  );
}
