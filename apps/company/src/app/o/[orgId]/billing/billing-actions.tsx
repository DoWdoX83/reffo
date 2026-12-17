"use client";

import type { BillingInterval, BillingOffer, CurrencyCode } from "@reffo/types";
import { Alert, Button, cn } from "@reffo/ui";
import { formatMoney } from "@reffo/utils";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { openPortalAction, startCheckoutAction } from "./actions";

export function SubscribeForm({
  organizationId,
  offers,
  currency,
  returnTo,
}: {
  organizationId: string;
  offers: BillingOffer[];
  currency: CurrencyCode;
  /** Page to come back to after Stripe Checkout (billing page by default). */
  returnTo?: "billing" | "commissions";
}) {
  const t = useTranslations("billing");
  const [interval, setInterval] = useState<BillingInterval>("month");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const monthly = offers.find((o) => o.interval === "month")?.amountMinor;

  function subscribe() {
    setError(null);
    startTransition(async () => {
      const result = await startCheckoutAction(organizationId, { interval, returnTo });
      if (result.ok) window.location.assign(result.data.url);
      else setError(result.message);
    });
  }

  return (
    <div className="flex flex-col gap-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <div
        role="radiogroup"
        aria-label={t("chooseTitle")}
        className="grid grid-cols-1 gap-3 sm:grid-cols-2"
      >
        {offers.map((offer) => {
          const selected = interval === offer.interval;
          const savedMonths =
            offer.interval === "year" && monthly
              ? Math.round((monthly * 12 - offer.amountMinor) / monthly)
              : 0;
          return (
            <label
              key={offer.interval}
              className={cn(
                "rounded-card flex cursor-pointer flex-col gap-1 border p-4 transition-colors",
                "has-[:focus-visible]:ring-brand/40 has-[:focus-visible]:ring-2",
                selected
                  ? "border-primary bg-primary-soft"
                  : "border-border hover:bg-surface-muted",
              )}
            >
              <input
                type="radio"
                name="interval"
                value={offer.interval}
                checked={selected}
                onChange={() => setInterval(offer.interval)}
                disabled={pending}
                className="sr-only"
              />
              <span className="flex items-center justify-between gap-2 text-sm font-medium">
                {t(offer.interval === "month" ? "monthly" : "yearly")}
                {savedMonths > 0 && (
                  <span className="text-success-fg text-xs font-medium">
                    {t("yearlySaving", { months: savedMonths })}
                  </span>
                )}
              </span>
              <span className="text-lg font-semibold">
                {t(offer.interval === "month" ? "perMonth" : "perYear", {
                  amount: formatMoney(offer.amountMinor, currency),
                })}
              </span>
            </label>
          );
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={subscribe} loading={pending}>
          {t("subscribe")}
        </Button>
        <span className="text-fg-muted text-sm">{t("vatNote")}</span>
      </div>
    </div>
  );
}

export function ManageButton({ organizationId }: { organizationId: string }) {
  const t = useTranslations("billing");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function open() {
    setError(null);
    startTransition(async () => {
      const result = await openPortalAction(organizationId);
      if (result.ok) window.location.assign(result.data.url);
      else setError(result.message);
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {error && <Alert tone="danger">{error}</Alert>}
      <div>
        <Button variant="secondary" onClick={open} loading={pending}>
          {t("manage")}
        </Button>
      </div>
    </div>
  );
}
