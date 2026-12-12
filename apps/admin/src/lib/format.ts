import type { CurrencyCode } from "@reffo/types";
import { formatMoney } from "@reffo/utils";

export const money = (minor: number, currency: CurrencyCode = "EUR") =>
  formatMoney(minor, currency);

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeZone: "Europe/Paris",
});
const dateTimeFormat = new Intl.DateTimeFormat("fr-FR", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Paris",
});
const monthFormat = new Intl.DateTimeFormat("fr-FR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

export const date = (iso: string | null) => (iso ? dateFormat.format(new Date(iso)) : "—");
export const dateTime = (iso: string | null) => (iso ? dateTimeFormat.format(new Date(iso)) : "—");
/** `YYYY-MM` or `YYYY-MM-DD` → "décembre 2026". */
export const month = (value: string) =>
  monthFormat.format(new Date(`${value.slice(0, 7)}-01T00:00:00Z`));

/** First positive integer of a search param, else 1. */
export function pageParam(value: string | string[] | undefined) {
  const n = Number(typeof value === "string" ? value : 1);
  return Number.isInteger(n) && n > 0 ? n : 1;
}

export const stringParam = (value: string | string[] | undefined) =>
  typeof value === "string" ? value : undefined;
