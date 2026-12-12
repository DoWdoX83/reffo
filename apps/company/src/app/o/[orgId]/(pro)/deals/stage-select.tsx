"use client";

import type { CurrencyCode, PipelineStage } from "@reffo/types";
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
  Field,
  Input,
  Select,
  toast,
} from "@reffo/ui";
import { parseMoneyInput } from "@reffo/utils";
import { useTranslations } from "next-intl";
import { useOptimistic, useState, useTransition } from "react";
import { updateDealStageAction } from "./actions";

const SIGNED = new Set(["won", "completed"]);

const toInput = (minor: number | null) =>
  minor == null ? "" : String(minor / 100).replace(".", ",");

export function StageSelect({
  organizationId,
  dealId,
  stageId,
  stages,
  currency,
  amountMinor,
  disabled,
}: {
  organizationId: string;
  dealId: string;
  stageId: string;
  stages: PipelineStage[];
  currency: CurrencyCode;
  /** Signed amount if known, else the estimate: prefills the signing dialog. */
  amountMinor: number | null;
  disabled?: boolean;
}) {
  const t = useTranslations("deals");
  const tCommon = useTranslations("common");
  const [, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(stageId);
  const [signingStage, setSigningStage] = useState<string | null>(null);
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startSigning] = useTransition();

  const category = (id: string) => stages.find((s) => s.id === id)?.category ?? "";
  const parsedAmount = amount.trim() ? parseMoneyInput(amount, currency) : undefined;
  const amountInvalid = parsedAmount === null || (parsedAmount ?? 0) < 0;

  const change = (next: string) => {
    if (next === current) return;
    if (SIGNED.has(category(next)) && !SIGNED.has(category(current))) {
      setAmount(toInput(amountMinor));
      setError(null);
      setSigningStage(next);
      return;
    }
    startTransition(async () => {
      setCurrent(next);
      const result = await updateDealStageAction(organizationId, dealId, next);
      if (!result.ok) toast.error(result.message);
      else toast.success(t("stageUpdated"));
    });
  };

  const confirmSigning = (event: React.FormEvent) => {
    event.preventDefault();
    if (!signingStage || amountInvalid) return;
    setError(null);
    startSigning(async () => {
      const result = await updateDealStageAction(
        organizationId,
        dealId,
        signingStage,
        parsedAmount ?? undefined,
      );
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setSigningStage(null);
      toast.success(t("stageUpdated"));
    });
  };

  return (
    <>
      <Select
        value={current}
        onValueChange={change}
        disabled={disabled}
        className="h-9 w-44"
        options={stages.map((s) => ({ value: s.id, label: s.name }))}
      />
      <Dialog
        open={signingStage !== null}
        onOpenChange={(open) => !open && !pending && setSigningStage(null)}
      >
        <DialogContent>
          <form noValidate onSubmit={confirmSigning} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader>
              <DialogTitle>{t("signDialog.title")}</DialogTitle>
              <DialogDescription>{t("signDialog.description")}</DialogDescription>
            </DialogHeader>
            <DialogBody className="flex flex-col gap-4">
              {error && <Alert tone="danger">{error}</Alert>}
              <Field
                label={t("signDialog.amount")}
                hint={amountMinor != null ? t("signDialog.amountHint") : undefined}
                error={amountInvalid ? t("signDialog.invalid") : undefined}
              >
                <Input
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  inputMode="decimal"
                  placeholder="12 000"
                  autoFocus
                  disabled={pending}
                />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button
                type="button"
                variant="ghost"
                onClick={() => setSigningStage(null)}
                disabled={pending}
              >
                {tCommon("cancel")}
              </Button>
              <Button type="submit" loading={pending} disabled={amountInvalid}>
                {t("signDialog.submit")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
