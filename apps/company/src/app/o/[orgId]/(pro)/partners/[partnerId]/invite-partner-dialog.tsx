"use client";

import type { PartnerInvitationLink } from "@reffo/types";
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
  Input,
  toast,
} from "@reffo/ui";
import { Copy, Send } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { createPartnerInvitationAction } from "../actions";

export function InvitePartnerDialog({
  organizationId,
  partnerId,
  email,
}: {
  organizationId: string;
  partnerId: string;
  email: string | null;
}) {
  const t = useTranslations("partners.invite");
  const tCommon = useTranslations("common");
  const format = useFormatter();
  const [link, setLink] = useState<PartnerInvitationLink | null>(null);
  const [pending, startTransition] = useTransition();

  const create = () => {
    startTransition(async () => {
      const result = await createPartnerInvitationAction(organizationId, partnerId);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      setLink(result.data);
    });
  };

  const copy = async () => {
    if (!link) return;
    await navigator.clipboard.writeText(link.url);
    toast.success(t("copied"));
  };

  return (
    <>
      <Button
        variant="secondary"
        onClick={create}
        loading={pending}
        disabled={!email}
        title={email ? undefined : t("emailRequired")}
      >
        <Send aria-hidden="true" />
        {t("button")}
      </Button>
      <Dialog open={link !== null} onOpenChange={(open) => !open && setLink(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
            <DialogDescription>{t("description", { email: link?.email ?? "" })}</DialogDescription>
          </DialogHeader>
          <DialogBody className="flex flex-col gap-4">
            <div className="flex gap-2">
              <Input
                readOnly
                value={link?.url ?? ""}
                aria-label={t("linkLabel")}
                onFocus={(e) => e.currentTarget.select()}
              />
              <Button type="button" onClick={copy} className="shrink-0">
                <Copy aria-hidden="true" />
                {t("copy")}
              </Button>
            </div>
            <Alert tone="info">
              {t("expires", {
                date: link ? format.dateTime(new Date(link.expiresAt), { dateStyle: "long" }) : "",
              })}
            </Alert>
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setLink(null)}>
              {tCommon("close")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
