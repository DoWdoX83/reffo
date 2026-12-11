/**
 * Money helpers. Amounts are always integers in ISO 4217 minor units, paired with
 * their currency. Amounts in different currencies are never summed implicitly.
 */
export const SUPPORTED_CURRENCIES = ["EUR", "CHF"] as const;
export type CurrencyCode = (typeof SUPPORTED_CURRENCIES)[number];

export const DEFAULT_CURRENCY: CurrencyCode = "EUR";

const MINOR_UNIT_DIGITS: Record<CurrencyCode, number> = { EUR: 2, CHF: 2 };

export type Money = { amountMinor: number; currency: CurrencyCode };

export function isCurrencyCode(value: string): value is CurrencyCode {
  return (SUPPORTED_CURRENCIES as readonly string[]).includes(value);
}

export function assertSafeMinor(amountMinor: number): void {
  if (!Number.isSafeInteger(amountMinor)) {
    throw new RangeError("Monetary amounts must be safe integers in minor units");
  }
}

/** Formats minor units for display, e.g. 125000 EUR -> "1 250,00 €" (fr-FR). */
export function formatMoney(amountMinor: number, currency: CurrencyCode, locale = "fr-FR"): string {
  assertSafeMinor(amountMinor);
  const digits = MINOR_UNIT_DIGITS[currency];
  const major = amountMinor / 10 ** digits;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(major);
}

/** Like formatMoney, but omits the minor units when they are zero: 345000 EUR -> "3 450 €". */
export function formatMoneyShort(
  amountMinor: number,
  currency: CurrencyCode,
  locale = "fr-FR",
): string {
  assertSafeMinor(amountMinor);
  const digits = MINOR_UNIT_DIGITS[currency];
  const fraction = amountMinor % 10 ** digits === 0 ? 0 : digits;
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: fraction,
    maximumFractionDigits: fraction,
  }).format(amountMinor / 10 ** digits);
}

/**
 * Parses a user-entered decimal string ("1 250,5", "1250.50") into minor units using
 * string arithmetic only (no floating point). Returns null when the input is invalid
 * or has more decimals than the currency allows.
 */
export function parseMoneyInput(input: string, currency: CurrencyCode): number | null {
  const digits = MINOR_UNIT_DIGITS[currency];
  const normalized = input.replace(/[\s\u00a0\u202f']/g, "").replace(",", ".");
  const match = /^(-?)(\d+)(?:\.(\d*))?$/.exec(normalized);
  if (!match) return null;
  const [, sign, whole = "0", fraction = ""] = match;
  if (fraction.length > digits) return null;
  const minor = BigInt(whole) * 10n ** BigInt(digits) + BigInt(fraction.padEnd(digits, "0") || "0");
  const value = Number(sign === "-" ? -minor : minor);
  return Number.isSafeInteger(value) ? value : null;
}

/** Sums amounts grouped by currency — never mixes currencies. */
export function sumByCurrency(items: readonly Money[]): Partial<Record<CurrencyCode, number>> {
  const totals: Partial<Record<CurrencyCode, number>> = {};
  for (const { amountMinor, currency } of items) {
    assertSafeMinor(amountMinor);
    totals[currency] = (totals[currency] ?? 0) + amountMinor;
  }
  return totals;
}
