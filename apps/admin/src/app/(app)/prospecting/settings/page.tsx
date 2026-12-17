import { Alert, Badge, Card, CardDescription, CardTitle } from "@reffo/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { DefinitionList, PageHeader } from "@/components/page";
import { getProspectingSettings } from "@/lib/api";
import { PromptEditor, SettingsForm, SmtpTest, SuppressionForm } from "./settings-forms";

export const metadata: Metadata = { title: "Configuration de la prospection" };

export default async function ProspectingSettingsPage() {
  const [view, t, tp] = await Promise.all([
    getProspectingSettings(),
    getTranslations("admin.prospecting.settings"),
    getTranslations("admin.prospecting"),
  ]);
  const env = view.environment;
  const flag = (ok: boolean) => <Badge tone={ok ? "success" : "neutral"}>{ok ? t("configured") : t("missing")}</Badge>;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader title={tp("tabs.settings")} description={t("description")} />

      <Card className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-1">
          <CardTitle>{t("environment")}</CardTitle>
          <CardDescription>{t("environmentDescription")}</CardDescription>
        </div>
        <DefinitionList
          items={[
            { label: "AGENT_ENABLED", value: <Badge tone={env.agentEnabled ? "success" : "neutral"}>{String(env.agentEnabled)}</Badge> },
            { label: "AGENT_DRY_RUN", value: <Badge tone={env.dryRun ? "info" : "warning"}>{String(env.dryRun)}</Badge> },
            { label: "GROQ_API_KEY", value: flag(env.groqConfigured) },
            { label: "SMTP", value: flag(env.smtpConfigured) },
            { label: "IMAP", value: flag(env.imapConfigured) },
            { label: "BRAVE", value: flag(env.braveConfigured) },
            { label: "POSTHOG", value: flag(env.posthogConfigured) },
            {
              label: t("ceilings"),
              value: t("ceilingsValue", {
                daily: env.dailyEmailCeiling,
                campaign: env.campaignEmailCeiling,
                braveDay: env.braveDailyCeiling,
                braveMonth: env.braveMonthlyCeiling,
              }),
            },
            {
              label: t("liveSending"),
              value: (
                <Badge tone={env.liveSendingPossible ? "warning" : "neutral"}>
                  {env.liveSendingPossible ? t("possible") : t("impossible")}
                </Badge>
              ),
            },
          ]}
        />
        {env.blockers.length > 0 && (
          <Alert tone="info">
            <ul className="list-disc pl-4">
              {env.blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </Alert>
        )}
      </Card>

      <SettingsForm settings={view.settings} />

      <Card className="flex flex-col gap-4 p-5">
        <div className="flex flex-col gap-1">
          <CardTitle>{t("prompts")}</CardTitle>
          <CardDescription>{t("promptsDescription")}</CardDescription>
        </div>
        <div className="grid gap-6 xl:grid-cols-2">
          <PromptEditor
            kind="qualification"
            label={t("qualificationPrompt")}
            builtIn={view.prompts.qualification.builtIn}
            active={view.prompts.qualification.active}
          />
          <PromptEditor
            kind="copywriting"
            label={t("copywritingPrompt")}
            builtIn={view.prompts.copywriting.builtIn}
            active={view.prompts.copywriting.active}
          />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1">
            <CardTitle>{t("smtp")}</CardTitle>
            <CardDescription>{t("smtpDescription")}</CardDescription>
          </div>
          <SmtpTest disabled={!env.smtpConfigured} />
        </Card>
        <Card className="flex flex-col gap-4 p-5">
          <div className="flex flex-col gap-1">
            <CardTitle>{t("suppression")}</CardTitle>
            <CardDescription>{t("suppressionDescription")}</CardDescription>
          </div>
          <SuppressionForm />
        </Card>
      </div>
    </div>
  );
}
