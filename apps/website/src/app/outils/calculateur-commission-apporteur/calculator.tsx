"use client";

import { Badge, Button, Card, cn, Field, Input } from "@reffo/ui";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";

type Mode = "percentage" | "fixed" | "tiers";
type Tier = { from: string; rate: string };

const MODES: { value: Mode; label: string }[] = [
  { value: "percentage", label: "Pourcentage" },
  { value: "fixed", label: "Montant fixe" },
  { value: "tiers", label: "Paliers" },
];

const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
const pct = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 });

function num(value: string) {
  const parsed = Number.parseFloat(value.replace(/\s/g, "").replace(",", "."));
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function NumberInput({
  value,
  onChange,
  suffix,
  ...props
}: {
  value: string;
  onChange: (value: string) => void;
  suffix: string;
  id?: string;
  "aria-describedby"?: string;
}) {
  return (
    <div className="relative">
      <Input
        {...props}
        inputMode="decimal"
        autoComplete="off"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="pr-10"
      />
      <span className="text-fg-muted pointer-events-none absolute inset-y-0 right-3 flex items-center text-sm">
        {suffix}
      </span>
    </div>
  );
}

/** Rate applied to the n-th deal (1-based): the last tier whose threshold is reached. */
function rateFor(n: number, tiers: { from: number; rate: number }[]) {
  let rate = 0;
  for (const tier of tiers) if (n >= tier.from) rate = tier.rate;
  return rate;
}

function Result({
  label,
  value,
  detail,
  highlight,
}: {
  label: string;
  value: string;
  detail?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-control flex flex-col gap-1 p-4",
        highlight ? "bg-primary text-on-primary" : "bg-surface-muted",
      )}
    >
      <span className={cn("text-sm", highlight ? "text-white/80" : "text-fg-muted")}>{label}</span>
      <span className="tabular text-2xl font-semibold tracking-tight" aria-live="polite">
        {value}
      </span>
      {detail && (
        <span className={cn("text-xs", highlight ? "text-white/80" : "text-fg-muted")}>
          {detail}
        </span>
      )}
    </div>
  );
}

export function CommissionCalculator() {
  const [mode, setMode] = useState<Mode>("percentage");

  const [amount, setAmount] = useState("8000");
  const [rate, setRate] = useState("10");
  const [minimum, setMinimum] = useState("");
  const [maximum, setMaximum] = useState("");

  const [fixed, setFixed] = useState("500");
  const [fixedDeals, setFixedDeals] = useState("12");

  const [deals, setDeals] = useState("12");
  const [average, setAverage] = useState("8000");
  const [tiers, setTiers] = useState<Tier[]>([
    { from: "1", rate: "10" },
    { from: "6", rate: "12" },
    { from: "11", rate: "15" },
  ]);

  // Percentage
  const raw = (num(amount) * num(rate)) / 100;
  const min = minimum.trim() ? num(minimum) : null;
  const max = maximum.trim() ? num(maximum) : null;
  let percentage = raw;
  if (min !== null && percentage < min) percentage = min;
  if (max !== null && percentage > max) percentage = max;
  const bounded = percentage !== raw;

  // Fixed
  const fixedTotal = num(fixed) * Math.floor(num(fixedDeals));

  // Tiers
  const count = Math.min(Math.floor(num(deals)), 1000);
  const dealAmount = num(average);
  const parsedTiers = tiers
    .map((tier) => ({ from: Math.max(1, Math.floor(num(tier.from))), rate: num(tier.rate) }))
    .sort((a, b) => a.from - b.from);
  let progressive = 0;
  for (let n = 1; n <= count; n++) progressive += (dealAmount * rateFor(n, parsedTiers)) / 100;
  const finalRate = rateFor(count, parsedTiers);
  const retroactive = (count * dealAmount * finalRate) / 100;
  const revenue = count * dealAmount;

  const updateTier = (index: number, patch: Partial<Tier>) =>
    setTiers((current) => current.map((tier, i) => (i === index ? { ...tier, ...patch } : tier)));

  return (
    <Card className="flex flex-col gap-6 p-5 sm:p-8">
      <div
        role="radiogroup"
        aria-label="Type de commission"
        className="bg-surface-muted rounded-control grid grid-cols-3 gap-1 p-1"
      >
        {MODES.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={mode === option.value}
            onClick={() => setMode(option.value)}
            className={cn(
              "rounded-[0.6rem] px-3 py-2 text-sm font-medium transition-colors",
              mode === option.value
                ? "bg-surface text-fg shadow-card"
                : "text-fg-muted hover:text-fg",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>

      {mode === "percentage" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Montant de l'affaire (HT)">
              <NumberInput value={amount} onChange={setAmount} suffix="€" />
            </Field>
            <Field label="Taux de commission">
              <NumberInput value={rate} onChange={setRate} suffix="%" />
            </Field>
            <Field label="Minimum par affaire" optional>
              <NumberInput value={minimum} onChange={setMinimum} suffix="€" />
            </Field>
            <Field label="Maximum par affaire" optional>
              <NumberInput value={maximum} onChange={setMaximum} suffix="€" />
            </Field>
          </div>
          <div className="flex flex-col gap-3">
            <Result
              highlight
              label="Commission de l'apporteur"
              value={eur.format(percentage)}
              detail={
                bounded
                  ? `${pct.format(num(rate))} % donnerait ${eur.format(raw)} : ${
                      min !== null && raw < min ? "minimum" : "plafond"
                    } appliqué`
                  : `${pct.format(num(rate))} % de ${eur.format(num(amount))}`
              }
            />
            <Result
              label="Part du montant reversée"
              value={`${pct.format(num(amount) ? (percentage / num(amount)) * 100 : 0)} %`}
            />
          </div>
        </div>
      )}

      {mode === "fixed" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label="Montant par affaire signée">
              <NumberInput value={fixed} onChange={setFixed} suffix="€" />
            </Field>
            <Field label="Nombre d'affaires" hint="Sur la période de votre choix">
              <NumberInput value={fixedDeals} onChange={setFixedDeals} suffix="aff." />
            </Field>
          </div>
          <div className="flex flex-col gap-3">
            <Result highlight label="Commission par affaire" value={eur.format(num(fixed))} />
            <Result label="Total sur la période" value={eur.format(fixedTotal)} />
          </div>
        </div>
      )}

      {mode === "tiers" && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1.2fr_1fr]">
          <div className="flex flex-col gap-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Field label="Affaires signées sur la période">
                <NumberInput value={deals} onChange={setDeals} suffix="aff." />
              </Field>
              <Field label="Montant moyen par affaire (HT)">
                <NumberInput value={average} onChange={setAverage} suffix="€" />
              </Field>
            </div>
            <fieldset className="flex flex-col gap-3">
              <legend className="text-fg mb-3 text-sm font-medium">
                Paliers (selon le numéro de l&apos;affaire)
              </legend>
              {tiers.map((tier, index) => (
                <div key={index} className="flex items-end gap-3">
                  <Field label={`À partir de l'affaire n°`} className="flex-1">
                    <NumberInput
                      value={tier.from}
                      onChange={(from) => updateTier(index, { from })}
                      suffix=""
                    />
                  </Field>
                  <Field label="Taux" className="flex-1">
                    <NumberInput
                      value={tier.rate}
                      onChange={(value) => updateTier(index, { rate: value })}
                      suffix="%"
                    />
                  </Field>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Supprimer le palier ${index + 1}`}
                    disabled={tiers.length === 1}
                    onClick={() => setTiers((current) => current.filter((_, i) => i !== index))}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              ))}
              {tiers.length < 6 && (
                <Button
                  type="button"
                  variant="soft"
                  size="sm"
                  className="self-start"
                  onClick={() =>
                    setTiers((current) => [
                      ...current,
                      {
                        from: String((parsedTiers.at(-1)?.from ?? 0) + 5),
                        rate: String((parsedTiers.at(-1)?.rate ?? 0) + 2),
                      },
                    ])
                  }
                >
                  <Plus aria-hidden="true" /> Ajouter un palier
                </Button>
              )}
            </fieldset>
          </div>
          <div className="flex flex-col gap-3">
            <Result
              highlight
              label="Mode progressif"
              value={eur.format(progressive)}
              detail="Chaque affaire au taux de son palier"
            />
            <Result
              label="Mode rétroactif"
              value={eur.format(retroactive)}
              detail={`${pct.format(finalRate)} % appliqué à toutes les affaires`}
            />
            <div className="text-fg-muted flex flex-wrap items-center gap-2 text-sm">
              <Badge tone="neutral">CA généré : {eur.format(revenue)}</Badge>
              <Badge tone="brand">
                Écart : {eur.format(Math.max(0, retroactive - progressive))}
              </Badge>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
