import type { CommissionPayoutMode, CurrencyCode } from "@reffo/types";
import { Badge, Button, Card, cn } from "@reffo/ui";
import { Check, Coins, HandCoins, UserPlus } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { ReactNode } from "react";
import { RuleDialog } from "@/app/o/[orgId]/(pro)/commissions/rule-dialog";
import { AddPartnerDialog } from "@/app/o/[orgId]/(pro)/partners/add-partner-dialog";
import { hideGettingStartedAction } from "@/app/o/[orgId]/getting-started-actions";

type Step = {
  key: string;
  icon: typeof Coins;
  title: string;
  description: string;
  done: boolean;
  action: ReactNode;
};

/**
 * First steps after subscribing: create a commission system, choose how commissions are
 * paid, then add a first partner (offered only once a commission system exists).
 */
export async function GettingStarted({
  organizationId,
  currency,
  hasCommissionRules,
  hasPartners,
  payoutMode,
  mandateMissing = false,
  canManageRules,
  canCreatePartners,
}: {
  organizationId: string;
  currency: CurrencyCode;
  hasCommissionRules: boolean;
  hasPartners: boolean;
  payoutMode: CommissionPayoutMode | null;
  /** Paying via reffo without the SEPA mandate for commissions yet. */
  mandateMissing?: boolean;
  canManageRules: boolean;
  canCreatePartners: boolean;
}) {
  const t = await getTranslations("dashboard.gettingStarted");

  const steps: Step[] = [];
  if (canManageRules || hasCommissionRules) {
    steps.push({
      key: "commission",
      icon: Coins,
      title: t("commission.title"),
      description: t("commission.description"),
      done: hasCommissionRules,
      action: canManageRules && (
        <RuleDialog
          organizationId={organizationId}
          currency={currency}
          trigger={<Button size="sm">{t("commission.cta")}</Button>}
        />
      ),
    });
  }
  if (canManageRules || payoutMode) {
    steps.push({
      key: "payoutMode",
      icon: HandCoins,
      title: t("payoutMode.title"),
      description: t(mandateMissing ? "payoutMode.mandateDescription" : "payoutMode.description"),
      done: payoutMode !== null && !mandateMissing,
      action: canManageRules && (
        <Button asChild size="sm" variant="secondary">
          <Link href={`/o/${organizationId}/commissions`}>{t("payoutMode.cta")}</Link>
        </Button>
      ),
    });
  }
  if (hasCommissionRules && (canCreatePartners || hasPartners)) {
    steps.push({
      key: "partner",
      icon: UserPlus,
      title: t("partner.title"),
      description: t("partner.description"),
      done: hasPartners,
      action: canCreatePartners && (
        <AddPartnerDialog organizationId={organizationId} label={t("partner.cta")} />
      ),
    });
  }
  if (steps.length === 0 || steps.every((step) => step.done)) return null;

  return (
    <Card className="flex flex-col gap-4 p-5">
      <div className="flex items-start justify-between gap-4">
        <div className="flex flex-col gap-0.5">
          <h2 className="font-semibold">{t("title")}</h2>
          <p className="text-fg-muted text-sm">{t("description")}</p>
        </div>
        <form action={hideGettingStartedAction.bind(null, organizationId)}>
          <Button type="submit" variant="ghost" size="sm">
            {t("hide")}
          </Button>
        </form>
      </div>
      <ol className="flex flex-col gap-2">
        {steps.map((step, index) => (
          <li
            key={step.key}
            className={cn(
              "rounded-control border-border flex flex-wrap items-center gap-4 border p-4",
              step.done && "bg-surface-muted",
            )}
          >
            <span
              className={cn(
                "flex size-9 shrink-0 items-center justify-center rounded-full",
                step.done
                  ? "bg-success-soft text-success-fg"
                  : "bg-primary-soft text-primary-fg-soft",
              )}
              aria-hidden="true"
            >
              {step.done ? <Check className="size-4" /> : <step.icon className="size-4" />}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-0.5">
              <p className={cn("text-sm font-medium", step.done && "text-fg-muted line-through")}>
                {index + 1}. {step.title}
              </p>
              <p className="text-fg-muted text-sm">{step.description}</p>
            </div>
            {step.done ? (
              <Badge tone="success">{t("done")}</Badge>
            ) : (
              <div className="flex items-center gap-3">
                <Badge>{t("optional")}</Badge>
                {step.action}
              </div>
            )}
          </li>
        ))}
      </ol>
    </Card>
  );
}
