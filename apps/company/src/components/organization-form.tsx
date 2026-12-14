"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Alert, Button, Field, Input, Select } from "@reffo/ui";
import { INDUSTRIES, createOrganizationSchema } from "@reffo/validation";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { Controller, useForm } from "react-hook-form";
import { type z } from "zod";
import type { ActionResult } from "@/lib/action-result";

const COUNTRIES = ["FR", "BE", "CH", "LU", "MC"] as const;

const formSchema = createOrganizationSchema.pick({
  name: true,
  industry: true,
  defaultCurrency: true,
  country: true,
});
export type OrganizationFormValues = z.input<typeof formSchema>;

/** Organization identity form, shared by onboarding (create) and settings (update). */
export function OrganizationForm<T>({
  defaultValues,
  submitLabel,
  action,
  onSuccess,
  readOnly,
  footer,
}: {
  defaultValues?: Partial<OrganizationFormValues>;
  submitLabel: string;
  action: (values: OrganizationFormValues) => Promise<ActionResult<T>>;
  onSuccess: (data: T) => void;
  readOnly?: boolean;
  footer?: React.ReactNode;
}) {
  const t = useTranslations("onboarding");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<OrganizationFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: { name: "", defaultCurrency: "EUR", country: "FR", ...defaultValues },
  });
  const { errors } = form.formState;

  const submit = form.handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      const result = await action(values);
      if (result.ok) return onSuccess(result.data);
      setError(result.message);
      for (const [path, message] of Object.entries(result.fieldErrors ?? {})) {
        form.setError(path as keyof OrganizationFormValues, { message });
      }
    });
  });

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      {error && <Alert tone="danger">{error}</Alert>}
      <fieldset disabled={readOnly || pending} className="flex flex-col gap-5">
        <Field label={t("name")} error={errors.name?.message}>
          <Input
            placeholder={t("namePlaceholder")}
            autoComplete="organization"
            {...form.register("name")}
          />
        </Field>
        <Field label={t("industry")} optional error={errors.industry?.message}>
          <Controller
            control={form.control}
            name="industry"
            render={({ field }) => (
              <Select
                value={field.value ?? undefined}
                onValueChange={field.onChange}
                placeholder={t("industryPlaceholder")}
                disabled={readOnly}
                options={INDUSTRIES.map((value) => ({ value, label: t(`industries.${value}`) }))}
              />
            )}
          />
        </Field>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label={t("currency")} error={errors.defaultCurrency?.message}>
            <Controller
              control={form.control}
              name="defaultCurrency"
              render={({ field }) => (
                <Select
                  value={field.value}
                  onValueChange={field.onChange}
                  disabled={readOnly}
                  options={(["EUR", "CHF"] as const).map((value) => ({
                    value,
                    label: t(`currencies.${value}`),
                  }))}
                />
              )}
            />
          </Field>
          <Field label={t("country")} error={errors.country?.message}>
            <Controller
              control={form.control}
              name="country"
              render={({ field }) => (
                <Select
                  value={field.value ?? undefined}
                  onValueChange={field.onChange}
                  disabled={readOnly}
                  options={COUNTRIES.map((value) => ({ value, label: t(`countries.${value}`) }))}
                />
              )}
            />
          </Field>
        </div>
      </fieldset>
      {footer}
      {!readOnly && (
        <Button type="submit" size="lg" loading={pending} className="self-start">
          {submitLabel}
        </Button>
      )}
    </form>
  );
}
