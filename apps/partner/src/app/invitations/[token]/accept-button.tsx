"use client";

import { Alert, Button, toast } from "@reffo/ui";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { acceptInvitationAction } from "@/lib/actions";

export function AcceptInvitationButton({ token }: { token: string }) {
  const t = useTranslations("partnerInvitation");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const accept = () => {
    setError(null);
    startTransition(async () => {
      const result = await acceptInvitationAction(token);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      toast.success(t("accepted"));
      router.replace("/");
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-3">
      {error && <Alert tone="danger">{error}</Alert>}
      <Button className="w-full" onClick={accept} loading={pending}>
        {t("accept")}
      </Button>
    </div>
  );
}
