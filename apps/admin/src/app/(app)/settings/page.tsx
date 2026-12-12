import { Card, CardDescription, CardHeader, CardTitle } from "@reffo/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DefinitionList, PageHeader } from "@/components/page";
import { getSettings } from "@/lib/api";
import { dateTime, money } from "@/lib/format";
import { FeatureFlagSwitch, FeeScheduleForm } from "./settings-forms";

export const metadata: Metadata = { title: "Paramètres" };

export default async function SettingsPage() {
  const [s, t] = await Promise.all([getSettings(), getTranslations("admin.settings")]);
  const canWrite = s.myRole === "super_admin";
  const fee = s.feeSchedule;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={t("title")} description={t("description")} />

      <Card className="flex flex-col gap-5 p-5">
        <CardHeader className="p-0">
          <CardTitle>{t("fees.title")}</CardTitle>
          <CardDescription>{t("fees.description")}</CardDescription>
        </CardHeader>
        {canWrite ? (
          <FeeScheduleForm
            partnerRateBps={fee.partnerRateBps}
            partnerMinMinor={fee.partnerMinMinor}
            termsVersion={fee.termsVersion}
          />
        ) : (
          <DefinitionList
            items={[
              {
                label: t("fees.rate"),
                value: `${(fee.partnerRateBps / 100).toLocaleString("fr-FR")} %`,
              },
              { label: t("fees.minimum"), value: money(fee.partnerMinMinor, fee.currency) },
              { label: t("fees.version"), value: fee.termsVersion },
            ]}
          />
        )}
        <p className="text-fg-muted text-xs">
          {t("fees.updatedAt", { date: dateTime(fee.updatedAt) })}
        </p>
      </Card>

      <Card className="flex flex-col gap-4 p-5">
        <CardHeader className="p-0">
          <CardTitle>{t("flags.title")}</CardTitle>
          <CardDescription>{t("flags.description")}</CardDescription>
        </CardHeader>
        {s.featureFlags.length === 0 ? (
          <p className="text-fg-muted text-sm">{t("flags.empty")}</p>
        ) : (
          <ul className="divide-border flex flex-col divide-y">
            {s.featureFlags.map((flag) => (
              <li key={flag.key} className="flex items-center justify-between gap-4 py-3">
                <div className="flex min-w-0 flex-col">
                  <code className="font-mono text-sm">{flag.key}</code>
                  {flag.description && (
                    <span className="text-fg-muted text-xs">{flag.description}</span>
                  )}
                </div>
                <FeatureFlagSwitch flagKey={flag.key} enabled={flag.enabled} disabled={!canWrite} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
