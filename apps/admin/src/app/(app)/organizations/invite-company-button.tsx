"use client";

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
  Select,
  toast,
} from "@reffo/ui";
import { UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition, type FormEvent } from "react";
import { inviteCompanyAction } from "@/lib/actions";

const FREE_DAYS = ["0", "14", "30", "60", "90", "180", "365"];

export function InviteCompanyButton() {
  const t = useTranslations("admin.invite");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [devLink, setDevLink] = useState<string>();
  const [freeDays, setFreeDays] = useState("30");
  const [pending, start] = useTransition();

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const email = String(new FormData(e.currentTarget).get("email") ?? "");
    start(async () => {
      const result = await inviteCompanyAction({ email, freeDays: Number(freeDays) });
      if (!result.ok) return setError(result.fieldErrors?.email ?? result.message);
      const { data } = result;
      if (data.devLink) return setDevLink(data.devLink);
      setOpen(false);
      toast.success(t(data.created ? "sent" : "sentExisting", { email: data.email }), {
        description: data.freeDays > 0 ? t("freeDaysToast", { days: data.freeDays }) : undefined,
      });
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (pending) return;
        setOpen(o);
        setError(undefined);
        setDevLink(undefined);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden="true" />
          {t("button")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit}>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description")}</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <Field label={t("email")} error={error}>
              <Input
                type="email"
                name="email"
                required
                autoComplete="off"
                placeholder="prenom@entreprise.fr"
              />
            </Field>
            <Field label={t("freeDays")} hint={t("freeDaysHint")}>
              <Select
                value={freeDays}
                onValueChange={setFreeDays}
                options={FREE_DAYS.map((value) => ({
                  value,
                  label: t("freeDaysOption", { days: Number(value) }),
                }))}
              />
            </Field>
            {devLink && (
              <Alert tone="warning">
                <span className="flex flex-col gap-2">
                  {t("devLink")}
                  <code className="font-mono text-xs break-all">{devLink}</code>
                </span>
              </Alert>
            )}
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
              {t("submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
