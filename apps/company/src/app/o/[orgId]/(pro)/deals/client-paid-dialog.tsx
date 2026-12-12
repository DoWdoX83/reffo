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
  toast,
} from "@reffo/ui";
import { Undo2, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { markClientPaidAction, unmarkClientPaidAction } from "./actions";

const today = () => new Date().toLocaleDateString("en-CA");

/** The company records that its client paid the deal: the commission becomes payable. */
export function ClientPaidDialog({
  organizationId,
  dealId,
  signedOn,
  amount,
}: {
  organizationId: string;
  dealId: string;
  /** YYYY-MM-DD, earliest allowed date. */
  signedOn: string;
  /** Formatted commission amount. */
  amount: string;
}) {
  const t = useTranslations("dealCommission.clientPaid");
  const tCommon = useTranslations("common");
  const [open, setOpen] = useState(false);
  const [paidOn, setPaidOn] = useState(today);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await markClientPaidAction(organizationId, dealId, paidOn);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setOpen(false);
      toast.success(t("success"));
    });
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (pending) return;
        setOpen(next);
        if (next) {
          setPaidOn(today());
          setError(null);
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">
          <Wallet aria-hidden="true" />
          {t("trigger")}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description", { amount })}</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            {error && <Alert tone="danger">{error}</Alert>}
            <Field label={t("paidOn")}>
              <Input
                type="date"
                value={paidOn}
                min={signedOn}
                max={today()}
                onChange={(e) => setPaidOn(e.target.value)}
                disabled={pending}
              />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => setOpen(false)} disabled={pending}>
              {tCommon("cancel")}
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

/** Undoes a client payment recorded by mistake, while the commission is unpaid. */
export function UndoClientPaidButton({
  organizationId,
  dealId,
}: {
  organizationId: string;
  dealId: string;
}) {
  const t = useTranslations("dealCommission.clientPaid");
  const [pending, startTransition] = useTransition();
  return (
    <Button
      size="sm"
      variant="ghost"
      loading={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await unmarkClientPaidAction(organizationId, dealId);
          if (result.ok) toast.success(t("undone"));
          else toast.error(result.message);
        })
      }
    >
      <Undo2 aria-hidden="true" />
      {t("undo")}
    </Button>
  );
}
