"use client";

import { updateDealProspectSchema } from "@reffo/validation";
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
  toast,
} from "@reffo/ui";
import { Pencil } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { updateDealProspectAction } from "../actions";

type Prospect = {
  prospectName: string;
  prospectCompany: string;
  prospectEmail: string;
  prospectPhone: string;
};

export function EditProspectDialog({
  organizationId,
  dealId,
  prospect,
}: {
  organizationId: string;
  dealId: string;
  prospect: { name: string; company: string | null; email: string | null; phone: string | null };
}) {
  const t = useTranslations("deals.detail");
  const tCommon = useTranslations("common");
  const initial = (): Prospect => ({
    prospectName: prospect.name,
    prospectCompany: prospect.company ?? "",
    prospectEmail: prospect.email ?? "",
    prospectPhone: prospect.phone ?? "",
  });
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Prospect>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const set = (key: keyof Prospect) => (event: React.ChangeEvent<HTMLInputElement>) =>
    setValues((current) => ({ ...current, [key]: event.target.value }));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const parsed = updateDealProspectSchema.safeParse(values);
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const path = issue.path.join(".");
        if (!next[path]) next[path] = issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    startTransition(async () => {
      const result = await updateDealProspectAction(organizationId, dealId, values);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setError(result.message);
        return;
      }
      setOpen(false);
      toast.success(t("editProspect.success"));
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (next) {
          setValues(initial());
          setErrors({});
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm" variant="ghost">
          <Pencil aria-hidden="true" />
          {t("editProspect.trigger")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{t("editProspect.title")}</DialogTitle>
            <DialogDescription>{t("editProspect.description")}</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            {error && <Alert tone="danger">{error}</Alert>}
            <Field label={t("prospectName")} error={errors.prospectName}>
              <Input
                value={values.prospectName}
                onChange={set("prospectName")}
                autoComplete="off"
                maxLength={160}
                disabled={pending}
              />
            </Field>
            <Field label={t("prospectCompany")} optional error={errors.prospectCompany}>
              <Input
                value={values.prospectCompany}
                onChange={set("prospectCompany")}
                autoComplete="off"
                maxLength={160}
                disabled={pending}
              />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label={t("prospectEmail")} optional error={errors.prospectEmail}>
                <Input
                  type="email"
                  inputMode="email"
                  value={values.prospectEmail}
                  onChange={set("prospectEmail")}
                  autoComplete="off"
                  maxLength={254}
                  disabled={pending}
                />
              </Field>
              <Field label={t("prospectPhone")} optional error={errors.prospectPhone}>
                <Input
                  type="tel"
                  inputMode="tel"
                  value={values.prospectPhone}
                  onChange={set("prospectPhone")}
                  autoComplete="off"
                  maxLength={32}
                  disabled={pending}
                />
              </Field>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              {tCommon("cancel")}
            </Button>
            <Button type="submit" loading={pending}>
              {t("editProspect.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
