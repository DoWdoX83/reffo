"use client";

import { Button, Field, Input, cn, toast } from "@reffo/ui";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useOptimistic, useState, useTransition, type FormEvent } from "react";
import { setFeatureFlagAction, updateFeeScheduleAction } from "@/lib/actions";

export function FeeScheduleForm({
  partnerRateBps,
  partnerMinMinor,
  termsVersion,
}: {
  partnerRateBps: number;
  partnerMinMinor: number;
  termsVersion: string;
}) {
  const t = useTranslations("admin.settings.fees");
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const rate = Number(String(form.get("rate")).replace(",", "."));
    const min = Number(String(form.get("minimum")).replace(",", "."));
    start(async () => {
      const result = await updateFeeScheduleAction({
        partnerRateBps: Math.round(rate * 100),
        partnerMinMinor: Math.round(min * 100),
        termsVersion: String(form.get("termsVersion") ?? "").trim(),
      });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) toast.error(result.message);
        return;
      }
      setErrors({});
      toast.success(t("saved"));
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label={t("rate")} hint={t("rateHint")} error={errors.partnerRateBps}>
          <Input
            name="rate"
            inputMode="decimal"
            required
            defaultValue={String(partnerRateBps / 100).replace(".", ",")}
          />
        </Field>
        <Field label={t("minimum")} hint={t("minimumHint")} error={errors.partnerMinMinor}>
          <Input
            name="minimum"
            inputMode="decimal"
            required
            defaultValue={(partnerMinMinor / 100).toFixed(2).replace(".", ",")}
          />
        </Field>
        <Field label={t("version")} hint={t("versionHint")} error={errors.termsVersion}>
          <Input name="termsVersion" required defaultValue={termsVersion} maxLength={40} />
        </Field>
      </div>
      <div>
        <Button type="submit" loading={pending}>
          {t("save")}
        </Button>
      </div>
    </form>
  );
}

export function FeatureFlagSwitch({
  flagKey,
  enabled,
  disabled,
}: {
  flagKey: string;
  enabled: boolean;
  disabled: boolean;
}) {
  const t = useTranslations("admin.settings.flags");
  const router = useRouter();
  const [optimistic, setOptimistic] = useOptimistic(enabled);
  const [pending, start] = useTransition();

  const toggle = () =>
    start(async () => {
      setOptimistic(!optimistic);
      const result = await setFeatureFlagAction(flagKey, { enabled: !optimistic }).catch(
        () => null,
      );
      if (!result) return void toast.error(t("failed"));
      if (!result.ok) return void toast.error(result.message);
      toast.success(t(!optimistic ? "enabled" : "disabled", { key: flagKey }));
      router.refresh();
    });

  return (
    <button
      type="button"
      role="switch"
      aria-checked={optimistic}
      aria-label={flagKey}
      disabled={disabled || pending}
      onClick={toggle}
      className={cn(
        "relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-60",
        optimistic ? "bg-primary" : "bg-border-strong",
      )}
    >
      <span
        className={cn(
          "bg-surface shadow-card inline-block size-5 rounded-full transition-transform",
          optimistic ? "translate-x-[22px]" : "translate-x-0.5",
        )}
      />
    </button>
  );
}
