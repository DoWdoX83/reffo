"use client";

import { Button, ConfirmDialog, toast } from "@reffo/ui";
import { RotateCw, Trash2, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { inviteMemberAction, removeMemberAction, revokeMemberInvitationAction } from "./actions";

export function RemoveMemberButton({
  organizationId,
  memberId,
  name,
}: {
  organizationId: string;
  memberId: string;
  name: string;
}) {
  const t = useTranslations("team.remove");
  return (
    <ConfirmDialog
      tone="danger"
      title={t("title", { name })}
      description={t("description")}
      confirmLabel={t("confirm")}
      onConfirm={async () => {
        const result = await removeMemberAction(organizationId, memberId);
        if (!result.ok) {
          toast.error(result.message);
          return;
        }
        toast.success(t("done", { name }));
      }}
      trigger={
        <Button variant="ghost" size="sm" className="text-danger-fg">
          <Trash2 aria-hidden="true" />
          {t("button")}
        </Button>
      }
    />
  );
}

export function InvitationActions({
  organizationId,
  invitationId,
  email,
}: {
  organizationId: string;
  invitationId: string;
  email: string;
}) {
  const t = useTranslations("team.invitations");
  const [pending, startTransition] = useTransition();

  const resend = () =>
    startTransition(async () => {
      const result = await inviteMemberAction(organizationId, { email });
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      toast.success(t(result.data.devUrl ? "resentDev" : "resent", { email }));
    });

  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="sm" onClick={resend} loading={pending}>
        <RotateCw aria-hidden="true" />
        {t("resend")}
      </Button>
      <ConfirmDialog
        tone="danger"
        title={t("revokeTitle", { email })}
        description={t("revokeDescription")}
        confirmLabel={t("revoke")}
        onConfirm={async () => {
          const result = await revokeMemberInvitationAction(organizationId, invitationId);
          if (!result.ok) {
            toast.error(result.message);
            return;
          }
          toast.success(t("revoked", { email }));
        }}
        trigger={
          <Button variant="ghost" size="sm" className="text-danger-fg">
            <X aria-hidden="true" />
            {t("revoke")}
          </Button>
        }
      />
    </div>
  );
}
