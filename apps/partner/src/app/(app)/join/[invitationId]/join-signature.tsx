"use client";

import { Alert, Button, SignaturePanel, toast } from "@reffo/ui";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { contractChallengeAction, signAndJoinAction } from "@/lib/actions";

export function JoinSignature({
  invitationId,
  partnerId,
  alreadySigned,
}: {
  invitationId: string;
  partnerId: string;
  alreadySigned: boolean;
}) {
  const t = useTranslations("partnerJoin");
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const done = () => {
    toast.success(t("joined"));
    router.push(`/companies/${partnerId}`);
    router.refresh();
  };

  if (alreadySigned) {
    // The signature is recorded but joining failed earlier: the code is no longer checked.
    const join = () =>
      startTransition(async () => {
        const result = await signAndJoinAction(invitationId, "000000");
        if (!result.ok) {
          setError(result.message);
          return;
        }
        done();
      });
    return (
      <div className="flex flex-col gap-3">
        {error && <Alert tone="danger">{error}</Alert>}
        <Alert tone="success">{t("alreadySigned")}</Alert>
        <Button onClick={join} loading={pending}>
          {t("join")}
        </Button>
      </div>
    );
  }

  return (
    <SignaturePanel
      consentLabel={t("consent")}
      submitLabel={t("signAndJoin")}
      requestCode={() => contractChallengeAction(invitationId)}
      sign={(code) => signAndJoinAction(invitationId, code)}
      onSigned={done}
    />
  );
}
