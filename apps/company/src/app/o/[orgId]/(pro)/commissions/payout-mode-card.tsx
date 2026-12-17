"use client";

import type {
  BillingOffer,
  CommissionFeeSchedule,
  CommissionPayoutMode,
  CurrencyCode,
} from "@reffo/types";
import {
  Alert,
  Badge,
  Button,
  Card,
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Skeleton,
  cn,
  toast,
} from "@reffo/ui";
import { Building2, Check, CreditCard } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition, type ReactNode } from "react";
import { SubscribeForm } from "../../billing/billing-actions";
import { setPayoutModeAction } from "./actions";
import { CollectionDaySelect, PayoutTermsDialog, PayoutTermsLink } from "./payout-terms";

const MODES: { value: CommissionPayoutMode; icon: typeof Building2; available: boolean }[] = [
  { value: "off_platform", icon: Building2, available: true },
  { value: "stripe_connect", icon: CreditCard, available: true },
];

/**
 * The payout mode is chosen once; the only change allowed is off-platform → reffo, for
 * subscribed organizations (not on the free tier). `devMode` (local only) allows switching.
 */
export function PayoutModeCard({
  organizationId,
  mode,
  canManage,
  freeTier = false,
  subscription,
  devMode = false,
  schedule,
  collectionDay,
  collectionDayNext,
  children,
}: {
  organizationId: string;
  mode: CommissionPayoutMode | null;
  schedule: CommissionFeeSchedule;
  collectionDay: number;
  collectionDayNext: { day: number; from: string } | null;
  canManage: boolean;
  /** Free tier granted by reffo: paying through reffo requires a subscription. */
  freeTier?: boolean;
  /** Offers shown to free-tier organizations; `canSubscribe` = billing.manage permission. */
  subscription?: { offers: BillingOffer[]; currency: CurrencyCode; canSubscribe: boolean };
  devMode?: boolean;
  /** Shown under the chosen mode (e.g. the SEPA mandate when paying via reffo). */
  children?: ReactNode;
}) {
  const t = useTranslations("commissions.payoutMode");
  const tCommon = useTranslations("common");
  const [choice, setChoice] = useState<CommissionPayoutMode | null>(null);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState<CommissionPayoutMode | null>(null);
  const [subscribeOpen, setSubscribeOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const subscribeDialog = freeTier && (
    <SubscribeToPayDialog
      open={subscribeOpen}
      onOpenChange={setSubscribeOpen}
      organizationId={organizationId}
      subscription={subscription}
    />
  );

  const confirm = (terms?: { termsVersion: string; collectionDay: number }) => {
    if (!choice) return;
    const selected = choice;
    setError(null);
    setChoice(null);
    setSaving(selected);
    startTransition(async () => {
      const result = await setPayoutModeAction(organizationId, selected, terms);
      if (!result.ok) {
        setError(result.message);
        setChoice(selected);
        return;
      }
      setChanging(false);
      setSaved(true);
      toast.success(t("saved"));
    });
  };

  if (pending && !choice) {
    return (
      <Card className="flex flex-col gap-4 p-5" aria-busy="true">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-semibold">{t("title")}</h2>
          <p className="text-fg-muted text-sm">{t("description")}</p>
        </div>
        <Skeleton className="h-[74px]" />
        {saving === "stripe_connect" && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <Skeleton className="h-10 w-80" />
              <Skeleton className="h-4 w-40" />
            </div>
            <Skeleton className="h-24" />
          </>
        )}
      </Card>
    );
  }

  if (mode && !changing) {
    const chosen = MODES.find((option) => option.value === mode)!;
    return (
      <Card className={cn("flex flex-col gap-4 p-5", saved && "animate-fade-in")}>
        <div className="flex flex-col gap-0.5">
          <h2 className="font-semibold">{t("title")}</h2>
          <p className="text-fg-muted text-sm">{t("description")}</p>
        </div>
        <div className="rounded-control border-border bg-surface-muted flex gap-3 border p-4 text-sm">
          <chosen.icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span className="flex flex-1 flex-col gap-1">
            <span className="font-medium">{t(`modes.${mode}.label`)}</span>
            <span className="text-fg-muted text-xs">{t(`modes.${mode}.hint`)}</span>
          </span>
        </div>
        {mode === "stripe_connect" && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CollectionDaySelect
              organizationId={organizationId}
              day={collectionDay}
              next={collectionDayNext}
              canManage={canManage}
            />
            <PayoutTermsLink schedule={schedule} day={collectionDay} />
          </div>
        )}
        {children}
        {mode === "off_platform" &&
          (freeTier ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-fg-muted text-xs">{t("upgrade.freeTier")}</p>
              <Button variant="secondary" size="sm" onClick={() => setSubscribeOpen(true)}>
                <CreditCard aria-hidden="true" />
                {t("subscribe.button")}
              </Button>
              {subscribeDialog}
            </div>
          ) : (
            canManage &&
            !devMode && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-fg-muted text-xs">{t("upgrade.hint")}</p>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setError(null);
                    setChanging(true);
                    setChoice("stripe_connect");
                  }}
                >
                  <CreditCard aria-hidden="true" />
                  {t("upgrade.button")}
                </Button>
              </div>
            )
          ))}
        {devMode && canManage && (
          <div>
            <Button variant="secondary" size="sm" onClick={() => setChanging(true)}>
              {t("devChange")}
            </Button>
          </div>
        )}
      </Card>
    );
  }

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex flex-col gap-0.5">
        <h2 className="font-semibold">{t("title")}</h2>
        <p className="text-fg-muted text-sm">{t("required")}</p>
      </div>
      {devMode && <Alert tone="info">{t("devHint")}</Alert>}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {MODES.map((option) => {
          const restricted = freeTier && option.value === "stripe_connect";
          const available = devMode || option.available;
          const disabled = !canManage || !available || option.value === mode;
          return (
            <button
              key={option.value}
              type="button"
              disabled={disabled}
              onClick={() => {
                setError(null);
                if (restricted) setSubscribeOpen(true);
                else setChoice(option.value);
              }}
              className={cn(
                "rounded-control border-border flex gap-3 border p-4 text-left text-sm transition-colors",
                "focus-visible:ring-brand/40 focus-visible:ring-2 focus-visible:outline-none",
                disabled ? "cursor-not-allowed opacity-60" : "hover:bg-surface-muted",
              )}
            >
              <option.icon className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              <span className="flex flex-col gap-1">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  {t(`modes.${option.value}.label`)}
                  {!available && <Badge>{t("soon")}</Badge>}
                  {restricted && <Badge tone="brand">{t("subscribersOnly")}</Badge>}
                  {option.value === mode && <Badge tone="success">{t("current")}</Badge>}
                </span>
                <span className="text-fg-muted text-xs">
                  {restricted ? t("upgrade.freeTier") : t(`modes.${option.value}.hint`)}
                </span>
              </span>
            </button>
          );
        })}
      </div>
      {changing && (
        <div>
          <Button variant="ghost" size="sm" onClick={() => setChanging(false)}>
            {tCommon("cancel")}
          </Button>
        </div>
      )}

      {subscribeDialog}

      {choice === "stripe_connect" && (
        <PayoutTermsDialog
          open
          onOpenChange={(open) => !open && setChoice(null)}
          schedule={schedule}
          initialDay={collectionDay}
          pending={pending}
          error={error}
          onAccept={confirm}
        />
      )}

      <Dialog
        open={choice === "off_platform"}
        onOpenChange={(open) => !open && !pending && setChoice(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("confirm.title")}</DialogTitle>
            <DialogDescription>
              {choice && t("confirm.description", { mode: t(`modes.${choice}.label`) })}
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            {error ? (
              <Alert tone="danger">{error}</Alert>
            ) : devMode ? (
              <Alert tone="info">{t("devHint")}</Alert>
            ) : (
              <Alert tone="warning">{t("confirm.warning")}</Alert>
            )}
          </DialogBody>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setChoice(null)} disabled={pending}>
              {tCommon("cancel")}
            </Button>
            <Button onClick={() => confirm()} loading={pending}>
              {t("confirm.submit")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/** Free tier: explains paying via reffo and subscribes right away (ends the free tier). */
function SubscribeToPayDialog({
  open,
  onOpenChange,
  organizationId,
  subscription,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organizationId: string;
  subscription?: { offers: BillingOffer[]; currency: CurrencyCode; canSubscribe: boolean };
}) {
  const t = useTranslations("commissions.payoutMode.subscribe");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          <ul className="flex flex-col gap-2 text-sm">
            {(["debit", "payouts", "fees"] as const).map((point) => (
              <li key={point} className="flex gap-2">
                <Check className="text-success-fg mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{t(`points.${point}`)}</span>
              </li>
            ))}
          </ul>
          <Alert tone="info">{t("replaces")}</Alert>
          {subscription?.canSubscribe && subscription.offers.length > 0 ? (
            <SubscribeForm
              organizationId={organizationId}
              offers={subscription.offers}
              currency={subscription.currency}
              returnTo="commissions"
            />
          ) : (
            <p className="text-fg-muted text-sm">{t("ownerOnly")}</p>
          )}
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
