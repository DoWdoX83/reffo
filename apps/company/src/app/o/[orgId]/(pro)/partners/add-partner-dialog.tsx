"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Alert,
  Button,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  Field,
  Input,
  cn,
  toast,
} from "@reffo/ui";
import { PARTNER_KINDS, createPartnerSchema } from "@reffo/validation";
import { Building2, Plus, User } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm, type Resolver } from "react-hook-form";
import { createPartnerAction } from "./actions";

type FormValues = {
  kind: (typeof PARTNER_KINDS)[number];
  firstName?: string;
  lastName?: string;
  companyName?: string;
  registrationNumber?: string;
  email?: string;
  phone?: string;
  city?: string;
};

const EMPTY: FormValues = {
  kind: "individual",
  firstName: "",
  lastName: "",
  companyName: "",
  registrationNumber: "",
  email: "",
  phone: "",
  city: "",
};

const KIND_ICONS = { individual: User, company: Building2 } as const;

export function AddPartnerDialog({
  organizationId,
  disabled,
  variant = "primary",
  label,
}: {
  organizationId: string;
  disabled?: boolean;
  variant?: "primary" | "secondary";
  label?: string;
}) {
  const t = useTranslations("partners");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<FormValues>({
    // The API schema is a discriminated union; the form keeps every field and the
    // schema drops the ones that do not apply to the selected kind.
    resolver: zodResolver(createPartnerSchema) as unknown as Resolver<FormValues>,
    defaultValues: EMPTY,
  });
  const { errors } = form.formState;
  const [kind, firstName, lastName, companyName] = form.watch([
    "kind",
    "firstName",
    "lastName",
    "companyName",
  ]);
  const filled = (value?: string) => Boolean(value?.trim());
  const requiredFilled =
    kind === "company" ? filled(companyName) : filled(firstName) && filled(lastName);

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      form.reset(EMPTY);
      setError(null);
    }
  };

  const submit = form.handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      const result = await createPartnerAction(organizationId, values);
      if (!result.ok) {
        setError(result.message);
        for (const [path, message] of Object.entries(result.fieldErrors ?? {})) {
          form.setError(path as keyof FormValues, { message });
        }
        return;
      }
      toast.success(t("created"));
      onOpenChange(false);
      router.push(`/o/${organizationId}/partners/${result.data.id}`);
    });
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button variant={variant} disabled={disabled}>
          <Plus aria-hidden="true" />
          {label ?? t("add")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{t("form.title")}</DialogTitle>
            <DialogDescription>{t("form.description")}</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-5">
            {error && <Alert tone="danger">{error}</Alert>}
            <fieldset disabled={pending} className="flex flex-col gap-5">
              <div role="radiogroup" aria-label={t("form.kind")} className="grid grid-cols-2 gap-2">
                {PARTNER_KINDS.map((value) => {
                  const Icon = KIND_ICONS[value];
                  const selected = kind === value;
                  return (
                    <label
                      key={value}
                      className={cn(
                        "rounded-control flex h-11 cursor-pointer items-center justify-center gap-2 border text-sm font-medium transition-colors",
                        "has-[:focus-visible]:ring-brand/40 has-[:focus-visible]:ring-2",
                        selected
                          ? "border-primary bg-primary-soft text-primary-fg-soft"
                          : "border-border text-fg-muted hover:bg-surface-muted",
                      )}
                    >
                      <input
                        type="radio"
                        value={value}
                        className="sr-only"
                        {...form.register("kind", {
                          onChange: () => form.clearErrors(),
                        })}
                      />
                      <Icon className="size-4" aria-hidden="true" />
                      {t(`kinds.${value}`)}
                    </label>
                  );
                })}
              </div>

              {kind === "company" && (
                <>
                  <Field label={t("form.companyName")} error={errors.companyName?.message}>
                    <Input autoComplete="organization" {...form.register("companyName")} />
                  </Field>
                  <Field
                    label={t("form.registrationNumber")}
                    optional
                    error={errors.registrationNumber?.message}
                  >
                    <Input inputMode="numeric" {...form.register("registrationNumber")} />
                  </Field>
                  <p className="text-fg text-sm font-medium">{t("form.contactPerson")}</p>
                </>
              )}

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Field
                  label={t("form.firstName")}
                  optional={kind === "company"}
                  error={errors.firstName?.message}
                >
                  <Input autoComplete="given-name" {...form.register("firstName")} />
                </Field>
                <Field
                  label={t("form.lastName")}
                  optional={kind === "company"}
                  error={errors.lastName?.message}
                >
                  <Input autoComplete="family-name" {...form.register("lastName")} />
                </Field>
              </div>
              <Field label={t("form.email")} error={errors.email?.message}>
                <Input type="email" autoComplete="email" {...form.register("email")} />
              </Field>
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <Field label={t("form.phone")} optional error={errors.phone?.message}>
                  <Input type="tel" autoComplete="tel" {...form.register("phone")} />
                </Field>
                <Field label={t("form.city")} optional error={errors.city?.message}>
                  <Input autoComplete="address-level2" {...form.register("city")} />
                </Field>
              </div>
            </fieldset>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" loading={pending} disabled={!requiredFilled}>
              {t("form.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
