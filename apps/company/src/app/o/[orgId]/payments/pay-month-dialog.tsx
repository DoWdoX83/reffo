"use client";

import type { CommissionDue } from "@reffo/types";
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
import { formatMoney } from "@reffo/utils";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { payCommissionStatementAction } from "./actions";

const today = () => new Date().toLocaleDateString("en-CA");

/** Off-platform: the company paid a partner's month itself and records it. */
export function PayMonthDialog({
  organizationId,
  due,
  monthLabel,
}: {
  organizationId: string;
  due: CommissionDue;
  monthLabel: string;
}) {
  const t = useTranslations("commissionPayments.payDialog");
  const tCommon = useTranslations("common");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [paidOn, setPaidOn] = useState(today);
  const [reference, setReference] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setFieldErrors({});
    startTransition(async () => {
      const result = await payCommissionStatementAction(organizationId, {
        partnerId: due.partnerId,
        periodMonth: due.periodMonth,
        currency: due.currency,
        paidOn,
        reference,
      });
      if (!result.ok) {
        setError(result.message);
        setFieldErrors(result.fieldErrors ?? {});
        return;
      }
      setOpen(false);
      toast.success(t("success"));
      router.push(`/o/${organizationId}/payments/${result.data.id}`);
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
          setReference("");
          setError(null);
          setFieldErrors({});
        }
      }}
    >
      <DialogTrigger asChild>
        <Button size="sm">{t("trigger")}</Button>
      </DialogTrigger>
      <DialogContent>
        <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>
              {t("description", {
                amount: formatMoney(due.amountMinor, due.currency),
                partner: due.partnerName,
                month: monthLabel,
                count: due.dealCount,
              })}
            </DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            {error && <Alert tone="danger">{error}</Alert>}
            <Field label={t("paidOn")} error={fieldErrors.paidOn}>
              <Input
                type="date"
                value={paidOn}
                max={today()}
                onChange={(e) => setPaidOn(e.target.value)}
                disabled={pending}
              />
            </Field>
            <Field label={t("reference")} optional error={fieldErrors.reference}>
              <Input
                value={reference}
                onChange={(e) => setReference(e.target.value)}
                maxLength={140}
                placeholder={t("referencePlaceholder")}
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
