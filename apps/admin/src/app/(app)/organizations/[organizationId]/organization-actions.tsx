"use client";

import {
  Button,
  Checkbox,
  ConfirmDialog,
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
  Textarea,
  toast,
} from "@reffo/ui";
import { Ban, CalendarClock, Gift, RotateCcw } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  grantLicenseAction,
  setFreeTierAction,
  revokeOverrideAction,
  setOrganizationStatusAction,
} from "@/lib/actions";

function inDays(days: number) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function StatusButton({
  organizationId,
  status,
}: {
  organizationId: string;
  status: "active" | "suspended" | "closed";
}) {
  const t = useTranslations("admin.organization.status");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  if (status === "closed") return null;

  if (status === "suspended") {
    return (
      <ConfirmDialog
        trigger={
          <Button variant="secondary">
            <RotateCcw aria-hidden="true" />
            {t("reactivate")}
          </Button>
        }
        title={t("reactivateTitle")}
        description={t("reactivateDescription")}
        confirmLabel={t("reactivate")}
        onConfirm={async () => {
          const result = await setOrganizationStatusAction(organizationId, { status: "active" });
          if (!result.ok) return void toast.error(result.message);
          toast.success(t("reactivated"));
          router.refresh();
        }}
      />
    );
  }

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const reason = String(new FormData(e.currentTarget).get("reason") ?? "");
    start(async () => {
      const result = await setOrganizationStatusAction(organizationId, {
        status: "suspended",
        reason,
      });
      if (!result.ok) return setError(result.fieldErrors?.reason ?? result.message);
      setOpen(false);
      toast.success(t("suspended"));
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && (setOpen(o), setError(undefined))}>
      <DialogTrigger asChild>
        <Button variant="danger">
          <Ban aria-hidden="true" />
          {t("suspend")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("suspendTitle")}</DialogTitle>
            <DialogDescription>{t("suspendDescription")}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <Field label={t("reason")} error={error}>
              <Textarea name="reason" required minLength={3} maxLength={500} rows={3} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" variant="danger" loading={pending}>
              {t("suspend")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function GrantLicenseButton({ organizationId }: { organizationId: string }) {
  const t = useTranslations("admin.organization.license");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [lifetime, setLifetime] = useState(false);
  const [pending, start] = useTransition();

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    start(async () => {
      const result = await grantLicenseAction(organizationId, {
        lifetime,
        endsOn: lifetime ? undefined : form.get("endsOn"),
        reason: form.get("reason"),
      });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) toast.error(result.message);
        return;
      }
      setOpen(false);
      toast.success(t("granted"));
      router.refresh();
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !pending && (setOpen(o), setErrors({}), setLifetime(false))}
    >
      <DialogTrigger asChild>
        <Button variant="secondary">
          <Gift aria-hidden="true" />
          {t("grant")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <label className="flex items-center gap-3 text-sm">
              <Checkbox checked={lifetime} onCheckedChange={(v) => setLifetime(v === true)} />
              <span className="font-medium">{t("lifetime")}</span>
            </label>
            {!lifetime && (
              <Field label={t("endsOn")} error={errors.endsOn}>
                <Input
                  type="date"
                  name="endsOn"
                  required
                  min={inDays(1)}
                  defaultValue={inDays(30)}
                />
              </Field>
            )}
            <Field label={t("reason")} error={errors.reason}>
              <Textarea name="reason" required minLength={3} maxLength={500} rows={3} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" loading={pending}>
              {t("grant")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function RevokeOverrideButton({ overrideId }: { overrideId: string }) {
  const t = useTranslations("admin.organization.overrides");
  const router = useRouter();
  return (
    <ConfirmDialog
      trigger={
        <Button variant="ghost" size="sm">
          {t("revoke")}
        </Button>
      }
      title={t("revokeTitle")}
      description={t("revokeDescription")}
      confirmLabel={t("revoke")}
      tone="danger"
      onConfirm={async () => {
        const result = await revokeOverrideAction(overrideId);
        if (!result.ok) return void toast.error(result.message);
        toast.success(t("revokedToast"));
        router.refresh();
      }}
    />
  );
}

export function FreeTierButton({
  organizationId,
  endsAt,
}: {
  organizationId: string;
  endsAt: string | null;
}) {
  const t = useTranslations("admin.organization.freeTier");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const current = endsAt && new Date(endsAt).getTime() > Date.now() ? endsAt.slice(0, 10) : null;

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    start(async () => {
      const result = await setFreeTierAction(organizationId, {
        endsOn: form.get("endsOn"),
        reason: form.get("reason"),
      });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) toast.error(result.message);
        return;
      }
      setOpen(false);
      toast.success(t("saved"));
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && (setOpen(o), setErrors({}))}>
      <DialogTrigger asChild>
        <Button variant="secondary">
          <CalendarClock aria-hidden="true" />
          {current ? t("edit") : t("grant")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <Field label={t("endsOn")} hint={t("endsOnHint")} error={errors.endsOn}>
              <Input type="date" name="endsOn" required defaultValue={current ?? inDays(30)} />
            </Field>
            <Field label={t("reason")} error={errors.reason}>
              <Textarea name="reason" required minLength={3} maxLength={500} rows={3} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button
              type="button"
              variant="secondary"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              {t("cancel")}
            </Button>
            <Button type="submit" loading={pending}>
              {t("save")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
