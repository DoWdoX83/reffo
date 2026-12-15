"use client";

import { Alert, Button } from "@reffo/ui";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { acceptInvitationAction } from "./actions";

export function JoinForm({ token, organization }: { token: string; organization: string }) {
  const t = useTranslations("memberInvitation");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const join = () =>
    startTransition(async () => {
      setError(null);
      const result = await acceptInvitationAction(token);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      router.replace(`/o/${result.data.organizationId}`);
    });

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <Button className="w-full" onClick={join} loading={pending}>
        {t("join", { organization })}
      </Button>
    </div>
  );
}
