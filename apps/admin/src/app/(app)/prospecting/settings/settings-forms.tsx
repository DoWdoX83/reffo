"use client";

import { Alert, Button, Card, CardTitle, Checkbox, Field, Input, Textarea, toast } from "@reffo/ui";
import type { ProspectingPromptVersion, ProspectingSettings, ProviderKey } from "@reffo/types";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import {
  addProspectingSuppressionAction,
  resetProspectingPromptAction,
  saveProspectingPromptAction,
  testProspectingSmtpAction,
  updateProspectingSettingsAction,
} from "@/lib/prospecting-actions";

const PROVIDERS: ProviderKey[] = ["recherche_entreprises", "brave", "orias"];
const DAYS = [1, 2, 3, 4, 5, 6, 7] as const;

function Check({ checked, onChange, children, disabled }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; disabled?: boolean }) {
  return (
    <label className="flex items-start gap-2 text-sm">
      <Checkbox checked={checked} onCheckedChange={(c) => onChange(c === true)} disabled={disabled} className="mt-0.5" />
      <span>{children}</span>
    </label>
  );
}

export function SettingsForm({ settings }: { settings: ProspectingSettings }) {
  const t = useTranslations("admin.prospecting.settings");
  const router = useRouter();
  const [s, setS] = useState(settings);
  const [clearSuspension, setClearSuspension] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const set = <K extends keyof ProspectingSettings>(key: K, value: ProspectingSettings[K]) => setS((prev) => ({ ...prev, [key]: value }));
  const num = (key: keyof ProspectingSettings) => ({
    value: String(s[key] as number),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(key, Number(e.target.value) as never),
    type: "number" as const,
    min: 0,
  });

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    start(async () => {
      const result = await updateProspectingSettingsAction({
        agentEnabled: s.agentEnabled,
        dryRun: s.dryRun,
        sendingAuthorized: s.sendingAuthorized,
        minScore: s.minScore,
        dailyEmailLimit: s.dailyEmailLimit,
        campaignEmailLimit: s.campaignEmailLimit,
        sectorSplit: s.sectorSplit,
        workingDays: s.workingDays,
        sendStartHour: s.sendStartHour,
        sendEndHour: s.sendEndHour,
        braveDailyLimit: s.braveDailyLimit,
        braveMonthlyLimit: s.braveMonthlyLimit,
        braveCampaignLimit: s.braveCampaignLimit,
        groqQualificationModel: s.groqQualificationModel,
        groqCopyModel: s.groqCopyModel,
        groqDailyRequestLimit: s.groqDailyRequestLimit,
        groqDailyTokenLimit: s.groqDailyTokenLimit,
        trialEnabled: s.trialEnabled,
        trialDays: s.trialDays,
        pricingInEmail: s.pricingInEmail,
        providers: s.providers,
        clearSuspension,
      });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.message);
        return;
      }
      setErrors({});
      setClearSuspension(false);
      toast.success(t("saved"));
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Card className="flex flex-col gap-4 p-5">
        <CardTitle>{t("agent")}</CardTitle>
        {settings.suspendedReason && (
          <Alert tone="danger" title={t("suspended")}>
            <p>{settings.suspendedReason}</p>
            <div className="mt-2">
              <Check checked={clearSuspension} onChange={setClearSuspension}>
                {t("clearSuspension")}
              </Check>
            </div>
          </Alert>
        )}
        <Check checked={s.agentEnabled} onChange={(v) => set("agentEnabled", v)}>
          {t("agentEnabled")}
        </Check>
        <Check checked={s.dryRun} onChange={(v) => set("dryRun", v)}>
          {t("dryRun")}
        </Check>
        <Check checked={s.sendingAuthorized} onChange={(v) => set("sendingAuthorized", v)}>
          {t("sendingAuthorized")}
        </Check>
      </Card>

      <Card className="flex flex-col gap-4 p-5">
        <CardTitle>{t("targeting")}</CardTitle>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          <Field label={t("minScore")} error={errors.minScore}>
            <Input {...num("minScore")} max={100} />
          </Field>
          <Field label={t("dailyEmailLimit")} error={errors.dailyEmailLimit}>
            <Input {...num("dailyEmailLimit")} max={500} />
          </Field>
          <Field label={t("campaignEmailLimit")} error={errors.campaignEmailLimit}>
            <Input {...num("campaignEmailLimit")} max={5000} />
          </Field>
          <Field label={t("insurance")}>
            <Input type="number" min={0} max={500} value={String(s.sectorSplit.insurance)} onChange={(e) => set("sectorSplit", { ...s.sectorSplit, insurance: Number(e.target.value) })} />
          </Field>
          <Field label={t("credit")}>
            <Input type="number" min={0} max={500} value={String(s.sectorSplit.credit)} onChange={(e) => set("sectorSplit", { ...s.sectorSplit, credit: Number(e.target.value) })} />
          </Field>
          <Field label={t("sendStartHour")} error={errors.sendStartHour}>
            <Input {...num("sendStartHour")} max={23} />
          </Field>
          <Field label={t("sendEndHour")} error={errors.sendEndHour}>
            <Input {...num("sendEndHour")} max={24} />
          </Field>
        </div>
        <fieldset className="flex flex-col gap-2">
          <legend className="mb-1 text-sm font-medium">{t("workingDays")}</legend>
          <div className="flex flex-wrap gap-4">
            {DAYS.map((d) => (
              <Check
                key={d}
                checked={s.workingDays.includes(d)}
                onChange={(v) => set("workingDays", v ? [...new Set([...s.workingDays, d])].sort() : s.workingDays.filter((x) => x !== d))}
              >
                {t(`days.${d}`)}
              </Check>
            ))}
          </div>
        </fieldset>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 p-5">
          <CardTitle>{t("offer")}</CardTitle>
          <Check checked={s.trialEnabled} onChange={(v) => set("trialEnabled", v)}>
            {t("trialEnabled")}
          </Check>
          <Field label={t("trialDays")} error={errors.trialDays}>
            <Input {...num("trialDays")} min={1} max={30} />
          </Field>
          <Check checked={s.pricingInEmail} onChange={(v) => set("pricingInEmail", v)}>
            {t("pricingInEmail")}
          </Check>
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <CardTitle>{t("ai")}</CardTitle>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t("qualificationModel")} error={errors.groqQualificationModel}>
              <Input value={s.groqQualificationModel} onChange={(e) => set("groqQualificationModel", e.target.value)} />
            </Field>
            <Field label={t("copyModel")} error={errors.groqCopyModel}>
              <Input value={s.groqCopyModel} onChange={(e) => set("groqCopyModel", e.target.value)} />
            </Field>
            <Field label={t("groqDailyRequestLimit")} error={errors.groqDailyRequestLimit}>
              <Input {...num("groqDailyRequestLimit")} />
            </Field>
            <Field label={t("groqDailyTokenLimit")} error={errors.groqDailyTokenLimit}>
              <Input {...num("groqDailyTokenLimit")} />
            </Field>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-4 p-5">
          <CardTitle>{t("providers")}</CardTitle>
          {PROVIDERS.map((p) => (
            <div key={p} className="flex flex-col gap-2">
              <p className="text-sm font-medium">{t(`providerNames.${p}`)}</p>
              <div className="flex flex-wrap gap-4">
                <Check
                  checked={s.providers[p].enabled}
                  disabled={p === "orias"}
                  onChange={(v) => set("providers", { ...s.providers, [p]: { ...s.providers[p], enabled: v } })}
                >
                  {t("providerEnabled")}
                </Check>
                <Check
                  checked={s.providers[p].authorized}
                  disabled={p === "orias"}
                  onChange={(v) => set("providers", { ...s.providers, [p]: { ...s.providers[p], authorized: v } })}
                >
                  {t("providerAuthorized")}
                </Check>
              </div>
            </div>
          ))}
        </Card>

        <Card className="flex flex-col gap-4 p-5">
          <CardTitle>{t("brave")}</CardTitle>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Field label={t("braveDailyLimit")}>
              <Input {...num("braveDailyLimit")} />
            </Field>
            <Field label={t("braveMonthlyLimit")}>
              <Input {...num("braveMonthlyLimit")} />
            </Field>
            <Field label={t("braveCampaignLimit")}>
              <Input {...num("braveCampaignLimit")} />
            </Field>
          </div>
        </Card>
      </div>

      <div>
        <Button type="submit" loading={pending}>
          {t("save")}
        </Button>
      </div>
    </form>
  );
}

export function PromptEditor({
  kind,
  label,
  builtIn,
  active,
}: {
  kind: "qualification" | "copywriting";
  label: string;
  builtIn: string;
  active: ProspectingPromptVersion | null;
}) {
  const t = useTranslations("admin.prospecting.settings");
  const router = useRouter();
  const [content, setContent] = useState(active?.content ?? builtIn);
  const [pending, start] = useTransition();

  const save = () =>
    start(async () => {
      const result = await saveProspectingPromptAction({ kind, content });
      if (!result.ok) return void toast.error(result.message);
      toast.success(t("promptSaved"));
      router.refresh();
    });
  const reset = () =>
    start(async () => {
      const result = await resetProspectingPromptAction({ kind });
      if (!result.ok) return void toast.error(result.message);
      setContent(builtIn);
      toast.success(t("promptReset"));
      router.refresh();
    });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-medium">{label}</p>
        <span className="text-fg-muted text-xs">{active ? t("version", { version: active.version }) : t("builtIn")}</span>
      </div>
      <Textarea value={content} onChange={(e) => setContent(e.target.value)} rows={16} className="font-mono text-xs" maxLength={20000} />
      <div className="flex flex-wrap gap-2">
        <Button size="sm" loading={pending} onClick={save} disabled={content.trim().length < 50}>
          {t("savePrompt")}
        </Button>
        {active && (
          <Button size="sm" variant="secondary" disabled={pending} onClick={reset}>
            {t("resetPrompt")}
          </Button>
        )}
      </div>
    </div>
  );
}

export function SmtpTest({ disabled }: { disabled: boolean }) {
  const t = useTranslations("admin.prospecting.settings");
  const [pending, start] = useTransition();
  const test = (send: boolean) =>
    start(async () => {
      const result = await testProspectingSmtpAction({ send });
      if (!result.ok) return void toast.error(result.message);
      if (!result.data.ok) return void toast.error(result.data.error ?? "SMTP");
      toast.success(send ? t("testSent") : t("smtpOk"));
    });
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="secondary" disabled={disabled} loading={pending} onClick={() => test(false)}>
        {t("verifySmtp")}
      </Button>
      <Button variant="secondary" disabled={disabled || pending} onClick={() => test(true)}>
        {t("sendTest")}
      </Button>
    </div>
  );
}

export function SuppressionForm() {
  const t = useTranslations("admin.prospecting.settings");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const email = String(form.get("email") ?? "").trim();
    const domain = String(form.get("domain") ?? "").trim();
    start(async () => {
      const result = await addProspectingSuppressionAction({ email: email || undefined, domain: domain || undefined });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) toast.error(result.message);
        return;
      }
      setErrors({});
      formEl.reset();
      toast.success(t("suppressed"));
    });
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={t("suppressionEmail")} error={errors.email}>
          <Input name="email" type="email" maxLength={254} />
        </Field>
        <Field label={t("suppressionDomain")} error={errors.domain}>
          <Input name="domain" maxLength={253} placeholder="exemple.fr" />
        </Field>
      </div>
      <div>
        <Button type="submit" variant="secondary" loading={pending}>
          {t("suppress")}
        </Button>
      </div>
    </form>
  );
}
