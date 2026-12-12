"use client";

import type { InvitationPreview } from "@reffo/types";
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
} from "@reffo/ui";
import { FileSignature, Handshake } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** Opened on the home page when the partner arrives from an invitation link. */
export function InvitationDialog({
  invitationId,
  preview,
}: {
  invitationId: string;
  preview: InvitationPreview;
}) {
  const t = useTranslations("partnerInvitation");
  const router = useRouter();
  const [open, setOpen] = useState(true);
  const [pending, startTransition] = useTransition();

  const close = () => {
    setOpen(false);
    router.replace("/");
  };

  const review = () => startTransition(() => router.push(`/join/${invitationId}`));

  return (
    <Dialog open={open} onOpenChange={(next) => !next && close()}>
      <DialogContent>
        <DialogHeader>
          <div className="rounded-card bg-primary-soft text-primary-fg-soft mb-2 flex size-12 items-center justify-center">
            <Handshake className="size-5" aria-hidden="true" />
          </div>
          <DialogTitle>{t("title", { organization: preview.organizationName })}</DialogTitle>
          <DialogDescription>
            {t("subtitle", { organization: preview.organizationName })}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-3">
          <Alert tone="info">{t("emailHint", { email: preview.emailHint })}</Alert>
          <p className="text-fg-muted text-sm">{t("contractNotice")}</p>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={close} disabled={pending}>
            {t("later")}
          </Button>
          <Button onClick={review} loading={pending}>
            <FileSignature aria-hidden="true" />
            {t("review")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
