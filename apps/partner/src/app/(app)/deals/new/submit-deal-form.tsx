"use client";

import type { PartnerDealType } from "@reffo/types";
import { Alert, Button, Checkbox, Field, Input, Select, Textarea, toast } from "@reffo/ui";
import { parseMoneyInput } from "@reffo/utils";
import { Send } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { submitDealAction } from "@/lib/actions";

type Company = { partnerId: string; name: string; dealTypes: PartnerDealType[] };

type FormValues = {
  partnerId: string;
  title: string;
  prospectName: string;
  prospectCompany: string;
  prospectEmail: string;
  prospectPhone: string;
  dealTypeId: string;
  amount: string;
  description: string;
  prospectConsent: boolean;
};

export function SubmitDealForm({
  companies,
  initialPartnerId,
}: {
  companies: Company[];
  initialPartnerId?: string;
}) {
  const t = useTranslations("partnerDeals.new");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<FormValues>({
    defaultValues: {
      partnerId: initialPartnerId ?? (companies.length === 1 ? companies[0]!.partnerId : ""),
      title: "",
      prospectName: "",
      prospectCompany: "",
      prospectEmail: "",
      prospectPhone: "",
      dealTypeId: "",
      amount: "",
      description: "",
      prospectConsent: false,
    },
  });
  const { errors } = form.formState;
  const partnerId = form.watch("partnerId");
  const dealTypes = companies.find((c) => c.partnerId === partnerId)?.dealTypes ?? [];

  const submit = form.handleSubmit((values) => {
    setError(null);
    const amount = values.amount.trim() ? parseMoneyInput(values.amount, "EUR") : undefined;
    if (amount === null) {
      form.setError("amount", { message: t("invalidAmount") });
      return;
    }
    startTransition(async () => {
      const result = await submitDealAction({
        partnerId: values.partnerId,
        title: values.title,
        prospectName: values.prospectName,
        prospectCompany: values.prospectCompany,
        prospectEmail: values.prospectEmail,
        prospectPhone: values.prospectPhone,
        description: values.description,
        dealTypeId: values.dealTypeId || undefined,
        estimatedAmountMinor: amount,
        prospectConsent: values.prospectConsent,
      });
      if (!result.ok) {
        setError(result.message);
        for (const [path, message] of Object.entries(result.fieldErrors ?? {})) {
          form.setError(path as keyof FormValues, { message });
        }
        return;
      }
      toast.success(t("submitted"));
      router.push(`/deals/${result.data.id}`);
    });
  });

  const required = (message: string) => ({
    validate: (v: string) => v.trim().length > 0 || message,
  });

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {error && <Alert tone="danger">{error}</Alert>}
      <fieldset disabled={pending} className="flex flex-col gap-5">
        {companies.length > 1 && (
          <Field label={t("company")} error={errors.partnerId?.message}>
            <Controller
              control={form.control}
              name="partnerId"
              rules={required(t("companyRequired"))}
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={(v) => {
                    field.onChange(v);
                    form.setValue("dealTypeId", "");
                  }}
                  placeholder={t("companyPlaceholder")}
                  options={companies.map((c) => ({ value: c.partnerId, label: c.name }))}
                />
              )}
            />
          </Field>
        )}

        <Field label={t("dealTitle")} hint={t("dealTitleHint")} error={errors.title?.message}>
          <Input {...form.register("title", required(t("dealTitleRequired")))} maxLength={160} />
        </Field>

        {dealTypes.length > 0 && (
          <Field label={t("dealType")} optional error={errors.dealTypeId?.message}>
            <Controller
              control={form.control}
              name="dealTypeId"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder={t("dealTypePlaceholder")}
                  options={dealTypes.map((d) => ({ value: d.id, label: d.name }))}
                />
              )}
            />
          </Field>
        )}

        <div className="border-border flex flex-col gap-5 border-t pt-5">
          <p className="text-sm font-semibold">{t("prospectSection")}</p>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field label={t("prospectName")} error={errors.prospectName?.message}>
              <Input
                {...form.register("prospectName", required(t("prospectNameRequired")))}
                autoComplete="off"
                maxLength={160}
              />
            </Field>
            <Field label={t("prospectCompany")} optional error={errors.prospectCompany?.message}>
              <Input {...form.register("prospectCompany")} autoComplete="off" maxLength={160} />
            </Field>
            <Field label={t("prospectEmail")} optional error={errors.prospectEmail?.message}>
              <Input
                type="email"
                {...form.register("prospectEmail")}
                autoComplete="off"
                maxLength={254}
              />
            </Field>
            <Field label={t("prospectPhone")} optional error={errors.prospectPhone?.message}>
              <Input
                type="tel"
                {...form.register("prospectPhone")}
                autoComplete="off"
                maxLength={32}
              />
            </Field>
          </div>
        </div>

        <div className="border-border flex flex-col gap-5 border-t pt-5">
          <Field label={t("amount")} optional hint={t("amountHint")} error={errors.amount?.message}>
            <Input {...form.register("amount")} inputMode="decimal" placeholder="10 000" />
          </Field>
          <Field label={t("description")} optional error={errors.description?.message}>
            <Textarea {...form.register("description")} rows={5} maxLength={5000} />
          </Field>
        </div>

        <div className="flex flex-col gap-1.5">
          <Controller
            control={form.control}
            name="prospectConsent"
            rules={{ validate: (v) => v || t("consentRequired") }}
            render={({ field }) => (
              <label className="flex items-start gap-3 text-sm">
                <Checkbox
                  checked={field.value}
                  onCheckedChange={(v) => field.onChange(v === true)}
                  aria-invalid={errors.prospectConsent ? true : undefined}
                  className="mt-0.5"
                />
                <span className="text-fg-muted">{t("consent")}</span>
              </label>
            )}
          />
          {errors.prospectConsent?.message && (
            <p className="text-danger-fg text-sm">{errors.prospectConsent.message}</p>
          )}
        </div>
      </fieldset>

      <div className="flex justify-end gap-2">
        <Button asChild variant="ghost">
          <Link href="/deals">{t("cancel")}</Link>
        </Button>
        <Button type="submit" loading={pending}>
          <Send aria-hidden="true" />
          {t("submit")}
        </Button>
      </div>
    </form>
  );
}
