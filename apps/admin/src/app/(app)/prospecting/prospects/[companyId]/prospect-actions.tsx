"use client";

import {
  Button,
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
  toast,
} from "@reffo/ui";
import type { ProspectStatus } from "@reffo/types";
import { Check, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { eraseProspectAction, reviewProspectAction } from "@/lib/prospecting-actions";

function ReviewDialog({ companyId, decision }: { companyId: string; decision: "qualify" | "reject" }) {
  const t = useTranslations("admin.prospecting.prospect");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const reason = String(new FormData(e.currentTarget).get("reason") ?? "").trim();
    start(async () => {
      const result = await reviewProspectAction(companyId, { decision, reason: reason || undefined });
      if (!result.ok) return void toast.error(result.message);
      toast.success(t("reviewed"));
      setOpen(false);
      router.refresh();
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={decision === "qualify" ? "primary" : "secondary"}>
          {decision === "qualify" ? <Check aria-hidden="true" /> : <X aria-hidden="true" />}
          {t(decision)}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <DialogTitle>{t("reviewTitle")}</DialogTitle>
            <DialogDescription>{t("reviewDescription")}</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <Field label={t("reason")}>
              <Input name="reason" maxLength={500} />
            </Field>
          </DialogBody>
          <DialogFooter>
            <Button type="submit" loading={pending}>
              {t(decision)}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function ReviewProspectButtons({ companyId, status }: { companyId: string; status: ProspectStatus }) {
  return (
    <>
      {status !== "qualified" && <ReviewDialog companyId={companyId} decision="qualify" />}
      {status !== "rejected" && <ReviewDialog companyId={companyId} decision="reject" />}
    </>
  );
}

export function EraseProspectButton({ companyId }: { companyId: string }) {
  const t = useTranslations("admin.prospecting.prospect");
  const router = useRouter();
  return (
    <ConfirmDialog
      tone="danger"
      trigger={
        <Button variant="secondary">
          <Trash2 aria-hidden="true" />
          {t("erase")}
        </Button>
      }
      title={t("eraseTitle")}
      description={t("eraseDescription")}
      confirmLabel={t("erase")}
      onConfirm={async () => {
        const result = await eraseProspectAction(companyId);
        if (!result.ok) return void toast.error(result.message);
        toast.success(t("erased"));
        router.push("/prospecting/prospects");
      }}
    />
  );
}
