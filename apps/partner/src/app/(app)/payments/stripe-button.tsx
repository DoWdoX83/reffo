"use client";

import { Button, type ButtonProps, toast } from "@reffo/ui";
import { ExternalLink } from "lucide-react";
import { useTransition } from "react";
import { payoutRedirectAction } from "@/lib/actions";

export function StripeButton({
  kind,
  label,
  variant,
  returnToPartnerId,
}: {
  kind: "onboarding" | "dashboard";
  label: string;
  variant?: ButtonProps["variant"];
  /** Onboarding only: come back to this company's deal form instead of the payments page. */
  returnToPartnerId?: string;
}) {
  const [pending, startTransition] = useTransition();

  const open = () =>
    startTransition(async () => {
      const result = await payoutRedirectAction(kind, returnToPartnerId);
      if (!result.ok) {
        toast.error(result.message);
        return;
      }
      window.location.assign(result.data.url);
    });

  return (
    <Button onClick={open} loading={pending} variant={variant}>
      <ExternalLink aria-hidden="true" />
      {label}
    </Button>
  );
}
