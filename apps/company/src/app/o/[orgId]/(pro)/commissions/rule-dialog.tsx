"use client";

import type {
  CommissionBasis,
  CommissionRule,
  CommissionTierMetric,
  CommissionTierMode,
  CommissionTierPeriod,
  CurrencyCode,
} from "@reffo/types";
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
  DialogTrigger,
  Field,
  Input,
  Select,
  cn,
  toast,
} from "@reffo/ui";
import {
  formatMoney,
  parseMoneyInput,
  simulateCommissions,
  type SimulatedScale,
  type SimulatedTier,
} from "@reffo/utils";
import {
  COMMISSION_BASES,
  COMMISSION_TIER_METRICS,
  COMMISSION_TIER_MODES,
  COMMISSION_TIER_PERIODS,
  MAX_COMMISSION_TIERS,
} from "@reffo/validation";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition, type ReactNode } from "react";
import { useTierText } from "@/components/commission-rule-summary";
import { saveCommissionRuleAction } from "./actions";

type TierForm = {
  key: number;
  from: string;
  kind: "percentage" | "fixed";
  rate: string;
  fixedAmount: string;
  min: string;
  max: string;
  showBounds: boolean;
};

type FormState = {
  name: string;
  description: string;
  basis: CommissionBasis;
  rate: string;
  fixedAmount: string;
  min: string;
  max: string;
  metric: CommissionTierMetric;
  mode: CommissionTierMode;
  period: CommissionTierPeriod;
  tiers: TierForm[];
};

type Step = 1 | 2 | 3;

let tierKey = 0;

const toMajor = (minor: number | null | undefined) =>
  minor == null ? "" : String(minor / 100).replace(".", ",");

/** French-style decimal ("12,5"); undefined when empty, NaN when invalid. */
function decimal(value: string): number | undefined {
  const normalized = value.trim().replace(/\s/g, "").replace(",", ".");
  if (!normalized) return undefined;
  const n = Number(normalized);
  return Number.isFinite(n) ? n : Number.NaN;
}

/** Money in minor units; undefined when empty, NaN when invalid. */
function money(value: string, currency: CurrencyCode): number | undefined {
  if (!value.trim()) return undefined;
  return parseMoneyInput(value, currency) ?? Number.NaN;
}

const defaultFroms = (metric: CommissionTierMetric) =>
  metric === "deal_count" ? ["1", "6", "11"] : ["0", "50000", "100000"];

function newTier(from: string, previous?: TierForm): TierForm {
  return {
    key: ++tierKey,
    from,
    kind: previous?.kind ?? "percentage",
    rate: "",
    fixedAmount: "",
    min: "",
    max: "",
    showBounds: false,
  };
}

function initial(rule?: CommissionRule): FormState {
  const tiered = rule?.tiered;
  const metric = tiered?.metric ?? "deal_count";
  return {
    name: rule?.name ?? "",
    description: rule?.description ?? "",
    basis: rule?.basis === "margin_percentage" ? "revenue_percentage" : (rule?.basis ?? "tiered"),
    rate: rule?.ratePercent == null ? "" : String(rule.ratePercent).replace(".", ","),
    fixedAmount: toMajor(rule?.fixedAmountMinor),
    min: toMajor(rule?.minAmountMinor),
    max: toMajor(rule?.maxAmountMinor),
    metric,
    mode: tiered?.mode ?? "progressive",
    period: tiered?.period ?? "year",
    tiers: tiered
      ? tiered.tiers.map((tier) => ({
          key: ++tierKey,
          from: metric === "revenue" ? toMajor(tier.from) : String(tier.from),
          kind: tier.kind,
          rate: tier.ratePercent == null ? "" : String(tier.ratePercent).replace(".", ","),
          fixedAmount: toMajor(tier.fixedAmountMinor),
          min: toMajor(tier.minAmountMinor),
          max: toMajor(tier.maxAmountMinor),
          showBounds: tier.minAmountMinor != null || tier.maxAmountMinor != null,
        }))
      : [
          { ...newTier("1"), rate: "10" },
          { ...newTier("6"), rate: "15" },
        ],
  };
}

function tierFrom(form: FormState, tier: TierForm, index: number, currency: CurrencyCode) {
  if (index === 0) return form.metric === "deal_count" ? 1 : 0;
  if (form.metric === "revenue") return money(tier.from, currency);
  const n = decimal(tier.from);
  return n === undefined || Number.isInteger(n) ? n : Number.NaN;
}

function toPayload(form: FormState, currency: CurrencyCode) {
  const base = { name: form.name, description: form.description, basis: form.basis };
  if (form.basis === "fixed") {
    return { ...base, fixedAmountMinor: money(form.fixedAmount, currency) };
  }
  if (form.basis === "revenue_percentage") {
    return {
      ...base,
      ratePercent: decimal(form.rate),
      minAmountMinor: money(form.min, currency),
      maxAmountMinor: money(form.max, currency),
    };
  }
  return {
    ...base,
    tiered: {
      metric: form.metric,
      mode: form.mode,
      period: form.period,
      tiers: form.tiers.map((tier, index) => ({
        from: tierFrom(form, tier, index, currency),
        kind: tier.kind,
        ...(tier.kind === "percentage"
          ? {
              ratePercent: decimal(tier.rate),
              minAmountMinor: tier.showBounds ? money(tier.min, currency) : undefined,
              maxAmountMinor: tier.showBounds ? money(tier.max, currency) : undefined,
            }
          : { fixedAmountMinor: money(tier.fixedAmount, currency) }),
      })),
    },
  };
}

const valid = (n: number | undefined, required = true) =>
  n === undefined ? !required : !Number.isNaN(n) && n >= 0;

/** The scale described by the form, or null while it is incomplete. */
function toScale(form: FormState, currency: CurrencyCode): SimulatedScale | null {
  const payload = toPayload(form, currency);
  const tier = (t: {
    from?: number;
    kind: "percentage" | "fixed";
    ratePercent?: number;
    fixedAmountMinor?: number;
    minAmountMinor?: number;
    maxAmountMinor?: number;
  }): SimulatedTier | null => {
    const amountOk =
      t.kind === "fixed"
        ? valid(t.fixedAmountMinor) && (t.fixedAmountMinor ?? 0) > 0
        : valid(t.ratePercent) && (t.ratePercent ?? 0) > 0 && (t.ratePercent ?? 0) <= 100;
    if (
      !amountOk ||
      !valid(t.from) ||
      !valid(t.minAmountMinor, false) ||
      !valid(t.maxAmountMinor, false)
    ) {
      return null;
    }
    return {
      from: t.from ?? 0,
      kind: t.kind,
      ratePercent: t.ratePercent ?? null,
      fixedAmountMinor: t.fixedAmountMinor ?? null,
      minAmountMinor: t.minAmountMinor ?? null,
      maxAmountMinor: t.maxAmountMinor ?? null,
    };
  };

  if (!("tiered" in payload) || !payload.tiered) {
    const single = tier({
      from: 1,
      kind: payload.basis === "fixed" ? "fixed" : "percentage",
      ratePercent: "ratePercent" in payload ? payload.ratePercent : undefined,
      fixedAmountMinor: "fixedAmountMinor" in payload ? payload.fixedAmountMinor : undefined,
      minAmountMinor: "minAmountMinor" in payload ? payload.minAmountMinor : undefined,
      maxAmountMinor: "maxAmountMinor" in payload ? payload.maxAmountMinor : undefined,
    });
    return single ? { metric: "deal_count", mode: "progressive", tiers: [single] } : null;
  }
  const tiers = payload.tiered.tiers.map(tier);
  if (tiers.some((t) => t === null)) return null;
  const list = tiers as SimulatedTier[];
  if (list.some((t, i) => i > 0 && t.from <= list[i - 1]!.from)) return null;
  return { metric: form.metric, mode: form.mode, tiers: list };
}

function ChoiceCards<T extends string>({
  name,
  value,
  options,
  onChange,
  columns = 2,
}: {
  name: string;
  value: T;
  options: { value: T; label: string; hint?: string }[];
  onChange: (value: T) => void;
  columns?: 2 | 3;
}) {
  return (
    <div
      role="radiogroup"
      className={cn("grid gap-2", columns === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2")}
    >
      {options.map((option) => (
        <label
          key={option.value}
          className={cn(
            "rounded-control flex cursor-pointer flex-col gap-1 border px-3 py-2.5 text-sm transition-colors",
            "has-[:focus-visible]:ring-brand/40 has-[:focus-visible]:ring-2",
            value === option.value
              ? "border-primary bg-primary-soft text-primary-fg-soft"
              : "border-border hover:bg-surface-muted",
          )}
        >
          <input
            type="radio"
            name={name}
            value={option.value}
            checked={value === option.value}
            onChange={() => onChange(option.value)}
            className="sr-only"
          />
          <span className="font-medium">{option.label}</span>
          {option.hint && <span className="text-fg-muted text-xs">{option.hint}</span>}
        </label>
      ))}
    </div>
  );
}

function Preview({ scale, currency }: { scale: SimulatedScale; currency: CurrencyCode }) {
  const t = useTranslations("commissions.form.preview");
  const [deals, setDeals] = useState("12");
  const [average, setAverage] = useState("10 000");
  const count = Math.min(Math.max(Math.trunc(Number(deals) || 0), 0), 50);
  const averageMinor = parseMoneyInput(average, currency) ?? 0;
  const results = simulateCommissions(
    scale,
    Array.from({ length: count }, () => averageMinor),
  );
  const total = results.reduce((sum, r) => sum + r.amountMinor, 0);
  const fmt = (minor: number) => formatMoney(minor, currency);

  return (
    <div className="border-border flex flex-col gap-3 rounded-[12px] border p-4">
      <div className="flex flex-col gap-0.5">
        <p className="text-sm font-semibold">{t("title")}</p>
        <p className="text-fg-muted text-xs">{t("description")}</p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field label={t("deals")}>
          <Input value={deals} onChange={(e) => setDeals(e.target.value)} inputMode="numeric" />
        </Field>
        <Field label={t("average")}>
          <Input value={average} onChange={(e) => setAverage(e.target.value)} inputMode="decimal" />
        </Field>
      </div>
      {results.length > 0 && (
        <>
          <p className="text-base font-semibold">{t("total", { amount: fmt(total) })}</p>
          <div className="max-h-56 overflow-auto rounded-[8px] border">
            <table className="w-full text-sm">
              <thead className="bg-surface-muted text-fg-muted sticky top-0 text-left text-xs">
                <tr>
                  <th className="px-3 py-1.5 font-medium">{t("deal")}</th>
                  {scale.tiers.length > 1 && (
                    <th className="px-3 py-1.5 font-medium">{t("tier")}</th>
                  )}
                  <th className="px-3 py-1.5 text-right font-medium">{t("commission")}</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => (
                  <tr key={r.rank} className="border-border border-t">
                    <td className="px-3 py-1.5">{t("rank", { rank: r.rank })}</td>
                    {scale.tiers.length > 1 && <td className="px-3 py-1.5">{r.tierIndex + 1}</td>}
                    <td className="px-3 py-1.5 text-right">
                      <span className="font-medium">{fmt(r.amountMinor)}</span>
                      {r.catchUpMinor > 0 && (
                        <span className="text-fg-muted block text-xs">
                          {t("catchUp", { amount: fmt(r.catchUpMinor) })}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

export function RuleDialog({
  organizationId,
  currency,
  rule,
  trigger,
}: {
  organizationId: string;
  currency: CurrencyCode;
  rule?: CommissionRule;
  trigger?: ReactNode;
}) {
  const t = useTranslations("commissions");
  const tCommon = useTranslations("common");
  const { range } = useTierText(currency);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>(1);
  const [form, setForm] = useState<FormState>(() => initial(rule));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const scale = toScale(form, currency);
  const isTiered = form.basis === "tiered";

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));
  const setTier = (index: number, patch: Partial<TierForm>) =>
    setForm((prev) => ({
      ...prev,
      tiers: prev.tiers.map((tier, i) => (i === index ? { ...tier, ...patch } : tier)),
    }));

  const changeMetric = (metric: CommissionTierMetric) =>
    setForm((prev) => {
      const froms = defaultFroms(metric);
      return {
        ...prev,
        metric,
        tiers: prev.tiers.map((tier, i) => ({ ...tier, from: froms[i] ?? "" })),
      };
    });

  const addTier = () =>
    setForm((prev) => {
      const last = prev.tiers.at(-1);
      const lastFrom = decimal(last?.from ?? "") ?? 0;
      const gap = prev.metric === "deal_count" ? 5 : 50000;
      return { ...prev, tiers: [...prev.tiers, newTier(String(lastFrom + gap), last)] };
    });

  const onOpenChange = (next: boolean) => {
    setOpen(next);
    if (next) {
      setForm(initial(rule));
      setStep(1);
    }
    setErrors({});
    setError(null);
  };

  const fieldError = (path: string) => errors[path];
  const tierError = (index: number, field: string) => errors[`tiered.tiers.${index}.${field}`];

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (step < 3) {
      setStep((step + 1) as Step);
      return;
    }
    setError(null);
    setErrors({});
    startTransition(async () => {
      const result = await saveCommissionRuleAction(
        organizationId,
        rule?.id ?? null,
        toPayload(form, currency),
      );
      if (!result.ok) {
        setError(result.message);
        const fieldErrors = result.fieldErrors ?? {};
        setErrors(fieldErrors);
        if (Object.keys(fieldErrors).some((k) => k !== "name" && k !== "description")) setStep(2);
        return;
      }
      toast.success(t(rule ? "updated" : "created"));
      setOpen(false);
    });
  };

  const canContinue = step === 1 || (step === 2 ? scale !== null : form.name.trim() !== "");
  const steps = [t("form.steps.basis"), t("form.steps.terms"), t("form.steps.review")];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus aria-hidden="true" />
            {t("add")}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[min(48rem,calc(100dvh-2rem))] max-w-2xl">
        <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <DialogHeader>
            <p className="text-fg-muted text-xs font-medium">
              {t("form.stepOf", { current: step, total: 3 })} · {steps[step - 1]}
            </p>
            <DialogTitle>{t(rule ? "form.editTitle" : "form.createTitle")}</DialogTitle>
            <DialogDescription>
              {t(rule ? "form.editDescription" : "form.createDescription")}
            </DialogDescription>
            <div className="mt-2 flex gap-1.5" aria-hidden="true">
              {steps.map((label, index) => (
                <span
                  key={label}
                  className={cn(
                    "h-1 flex-1 rounded-full",
                    index < step ? "bg-primary" : "bg-surface-muted",
                  )}
                />
              ))}
            </div>
          </DialogHeader>

          <DialogBody className="flex flex-col gap-5">
            {error && <Alert tone="danger">{error}</Alert>}
            <fieldset disabled={pending} className="flex min-w-0 flex-col gap-5">
              {step === 1 && (
                <div className="flex flex-col gap-2">
                  <p className="text-sm font-medium">{t("form.basisQuestion")}</p>
                  <ChoiceCards
                    name="basis"
                    value={form.basis}
                    columns={3}
                    onChange={(value) => set("basis", value)}
                    options={COMMISSION_BASES.map((value) => ({
                      value,
                      label: t(`bases.${value}`),
                      hint: t(`basesHint.${value}`),
                    }))}
                  />
                </div>
              )}

              {step === 2 && form.basis === "revenue_percentage" && (
                <>
                  <Field label={t("form.rate")} error={fieldError("ratePercent")}>
                    <Input
                      value={form.rate}
                      onChange={(e) => set("rate", e.target.value)}
                      inputMode="decimal"
                      placeholder="10"
                    />
                  </Field>
                  <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <Field
                      label={t("form.min")}
                      optional
                      hint={t("form.minHint")}
                      error={fieldError("minAmountMinor")}
                    >
                      <Input
                        value={form.min}
                        onChange={(e) => set("min", e.target.value)}
                        inputMode="decimal"
                      />
                    </Field>
                    <Field
                      label={t("form.max")}
                      optional
                      hint={t("form.maxHint")}
                      error={fieldError("maxAmountMinor")}
                    >
                      <Input
                        value={form.max}
                        onChange={(e) => set("max", e.target.value)}
                        inputMode="decimal"
                      />
                    </Field>
                  </div>
                </>
              )}

              {step === 2 && form.basis === "fixed" && (
                <Field label={t("form.fixedAmount")} error={fieldError("fixedAmountMinor")}>
                  <Input
                    value={form.fixedAmount}
                    onChange={(e) => set("fixedAmount", e.target.value)}
                    inputMode="decimal"
                    placeholder="500"
                  />
                </Field>
              )}

              {step === 2 && isTiered && (
                <>
                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium">{t("form.metric")}</p>
                    <ChoiceCards
                      name="metric"
                      value={form.metric}
                      onChange={changeMetric}
                      options={COMMISSION_TIER_METRICS.map((value) => ({
                        value,
                        label: t(`form.metrics.${value}.label`),
                        hint: t(`form.metrics.${value}.hint`),
                      }))}
                    />
                  </div>

                  <Field label={t("form.period")}>
                    <Select
                      value={form.period}
                      onValueChange={(value) => set("period", value as CommissionTierPeriod)}
                      options={COMMISSION_TIER_PERIODS.map((value) => ({
                        value,
                        label: t(`form.periods.${value}`),
                      }))}
                    />
                  </Field>

                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium">{t("form.tiersTitle")}</p>
                    {fieldError("tiered.tiers") && (
                      <p className="text-danger-fg text-sm">{fieldError("tiered.tiers")}</p>
                    )}
                    <ol className="flex flex-col gap-3">
                      {form.tiers.map((tier, index) => (
                        <li
                          key={tier.key}
                          className="border-border flex flex-col gap-3 rounded-[12px] border p-3"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-semibold">
                              {t("form.tier", { index: index + 1 })}
                              {scale && (
                                <span className="text-fg-muted ml-2 font-normal">
                                  {range(scale, index)}
                                </span>
                              )}
                            </p>
                            {form.tiers.length > 2 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                aria-label={t("form.removeTier", { index: index + 1 })}
                                onClick={() =>
                                  set(
                                    "tiers",
                                    form.tiers.filter((_, i) => i !== index),
                                  )
                                }
                              >
                                <Trash2 aria-hidden="true" />
                              </Button>
                            )}
                          </div>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                            {index === 0 ? (
                              <div className="flex flex-col gap-1.5">
                                <p className="text-sm font-medium">
                                  {t(
                                    form.metric === "deal_count"
                                      ? "form.tierFromCount"
                                      : "form.tierFromRevenue",
                                  )}
                                </p>
                                <p className="text-fg-muted flex h-10 items-center text-sm">
                                  {t(
                                    form.metric === "deal_count"
                                      ? "form.tierStartCount"
                                      : "form.tierStartRevenue",
                                  )}
                                </p>
                              </div>
                            ) : (
                              <Field
                                label={t(
                                  form.metric === "deal_count"
                                    ? "form.tierFromCount"
                                    : "form.tierFromRevenue",
                                )}
                                error={tierError(index, "from")}
                              >
                                <Input
                                  value={tier.from}
                                  onChange={(e) => setTier(index, { from: e.target.value })}
                                  inputMode={form.metric === "deal_count" ? "numeric" : "decimal"}
                                />
                              </Field>
                            )}
                            <Field label={t("form.tierKind")}>
                              <Select
                                value={tier.kind}
                                onValueChange={(value) =>
                                  setTier(index, { kind: value as TierForm["kind"] })
                                }
                                options={(["percentage", "fixed"] as const).map((value) => ({
                                  value,
                                  label: t(`form.tierKinds.${value}`),
                                }))}
                              />
                            </Field>
                            {tier.kind === "percentage" ? (
                              <Field
                                label={t("form.tierRate")}
                                error={tierError(index, "ratePercent")}
                              >
                                <Input
                                  value={tier.rate}
                                  onChange={(e) => setTier(index, { rate: e.target.value })}
                                  inputMode="decimal"
                                  placeholder="10"
                                />
                              </Field>
                            ) : (
                              <Field
                                label={t("form.tierFixed")}
                                error={tierError(index, "fixedAmountMinor")}
                              >
                                <Input
                                  value={tier.fixedAmount}
                                  onChange={(e) => setTier(index, { fixedAmount: e.target.value })}
                                  inputMode="decimal"
                                  placeholder="400"
                                />
                              </Field>
                            )}
                          </div>
                          {tier.kind === "percentage" &&
                            (tier.showBounds ? (
                              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                <Field
                                  label={t("form.min")}
                                  optional
                                  error={tierError(index, "minAmountMinor")}
                                >
                                  <Input
                                    value={tier.min}
                                    onChange={(e) => setTier(index, { min: e.target.value })}
                                    inputMode="decimal"
                                  />
                                </Field>
                                <Field
                                  label={t("form.max")}
                                  optional
                                  error={tierError(index, "maxAmountMinor")}
                                >
                                  <Input
                                    value={tier.max}
                                    onChange={(e) => setTier(index, { max: e.target.value })}
                                    inputMode="decimal"
                                  />
                                </Field>
                              </div>
                            ) : (
                              <button
                                type="button"
                                className="text-primary-fg-soft w-fit text-xs font-medium hover:underline"
                                onClick={() => setTier(index, { showBounds: true })}
                              >
                                + {t("form.bounds")}
                              </button>
                            ))}
                        </li>
                      ))}
                    </ol>
                    {form.tiers.length < MAX_COMMISSION_TIERS && (
                      <Button
                        type="button"
                        variant="secondary"
                        size="sm"
                        className="w-fit"
                        onClick={addTier}
                      >
                        <Plus aria-hidden="true" />
                        {t("form.addTier")}
                      </Button>
                    )}
                  </div>

                  <div className="flex flex-col gap-2">
                    <p className="text-sm font-medium">{t("form.mode")}</p>
                    <ChoiceCards
                      name="mode"
                      value={form.mode}
                      onChange={(value) => set("mode", value)}
                      options={COMMISSION_TIER_MODES.map((value) => ({
                        value,
                        label: t(`form.modes.${value}.label`),
                        hint: t(`form.modes.${value}.hint`),
                      }))}
                    />
                  </div>
                </>
              )}

              {step === 3 && (
                <>
                  {scale && <Preview scale={scale} currency={currency} />}
                  <Field label={t("form.name")} error={fieldError("name")}>
                    <Input
                      value={form.name}
                      onChange={(e) => set("name", e.target.value)}
                      placeholder={t("form.namePlaceholder")}
                      maxLength={120}
                      autoFocus
                    />
                  </Field>
                  <Field label={t("form.description")} optional error={fieldError("description")}>
                    <Input
                      value={form.description}
                      onChange={(e) => set("description", e.target.value)}
                      maxLength={500}
                    />
                  </Field>
                  {rule && <Alert tone="info">{t("form.versionNotice")}</Alert>}
                </>
              )}
            </fieldset>
          </DialogBody>
          <DialogFooter>
            {step > 1 ? (
              <Button
                type="button"
                variant="ghost"
                onClick={() => setStep((step - 1) as Step)}
                disabled={pending}
              >
                {t("form.back")}
              </Button>
            ) : (
              <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
                {tCommon("cancel")}
              </Button>
            )}
            <Button type="submit" loading={pending} disabled={!canContinue}>
              {step < 3 ? t("form.next") : t(rule ? "form.submitEdit" : "form.submitCreate")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditRuleButton({
  organizationId,
  currency,
  rule,
}: {
  organizationId: string;
  currency: CurrencyCode;
  rule: CommissionRule;
}) {
  const t = useTranslations("commissions");
  return (
    <RuleDialog
      organizationId={organizationId}
      currency={currency}
      rule={rule}
      trigger={
        <Button variant="ghost" size="sm">
          <Pencil aria-hidden="true" />
          {t("edit")}
        </Button>
      }
    />
  );
}
