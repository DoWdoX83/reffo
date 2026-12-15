"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import type { MemberInvitationSent } from "@reffo/types";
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
import { inviteMemberSchema } from "@reffo/validation";
import { Copy, UserPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { inviteMemberAction } from "./actions";

type FormValues = { email: string };

export function InviteMemberDialog({ organizationId }: { organizationId: string }) {
  const t = useTranslations("team.invite");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devInvite, setDevInvite] = useState<MemberInvitationSent | null>(null);
  const [pending, startTransition] = useTransition();
  const form = useForm<FormValues>({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: { email: "" },
  });

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (!next) {
      form.reset({ email: "" });
      setError(null);
      setDevInvite(null);
    }
  };

  const submit = form.handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      const result = await inviteMemberAction(organizationId, values);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      if (result.data.devUrl) {
        setDevInvite(result.data);
        return;
      }
      toast.success(t("sent", { email: result.data.email }));
      onOpenChange(false);
    });
  });

  const copy = async () => {
    if (!devInvite?.devUrl) return;
    await navigator.clipboard.writeText(devInvite.devUrl);
    toast.success(t("copied"));
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        <Button>
          <UserPlus aria-hidden="true" />
          {t("button")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        {devInvite ? (
          <>
            <DialogHeader>
              <DialogTitle>{t("devTitle")}</DialogTitle>
              <DialogDescription>
                {t("devDescription", { email: devInvite.email })}
              </DialogDescription>
            </DialogHeader>
            <DialogBody>
              <Alert tone="warning" title={t("devNotice")}>
                <div className="mt-2 flex gap-2">
                  <Input
                    readOnly
                    value={devInvite.devUrl}
                    aria-label={t("linkLabel")}
                    onFocus={(e) => e.currentTarget.select()}
                  />
                  <Button type="button" onClick={copy} className="shrink-0">
                    <Copy aria-hidden="true" />
                    {t("copy")}
                  </Button>
                </div>
              </Alert>
            </DialogBody>
            <DialogFooter>
              <Button variant="secondary" onClick={() => onOpenChange(false)}>
                {tCommon("close")}
              </Button>
            </DialogFooter>
          </>
        ) : (
          <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader>
              <DialogTitle>{t("title")}</DialogTitle>
              <DialogDescription>{t("description")}</DialogDescription>
            </DialogHeader>
            <DialogBody className="flex flex-col gap-5">
              {error && <Alert tone="danger">{error}</Alert>}
              <Field label={t("email")} error={form.formState.errors.email?.message}>
                <Input
                  type="email"
                  autoComplete="off"
                  autoFocus
                  disabled={pending}
                  {...form.register("email")}
                />
              </Field>
              <Alert tone="info">{t("rights")}</Alert>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                {tCommon("cancel")}
              </Button>
              <Button type="submit" loading={pending}>
                {t("submit")}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
