import type { LocaleCode } from "@reffo/types";
import fr from "../messages/fr.json";

/** Only French ships today; the structure is ready for en / de / it. */
export const LOCALES = ["fr"] as const satisfies readonly LocaleCode[];
export type AppLocale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: AppLocale = "fr";
export const DEFAULT_TIME_ZONE = "Europe/Paris";

export type Messages = typeof fr;

const catalogs: Record<AppLocale, Messages> = { fr };

export function isSupportedLocale(value: string | null | undefined): value is AppLocale {
  return LOCALES.includes(value as AppLocale);
}

export function getMessages(locale: AppLocale = DEFAULT_LOCALE): Messages {
  return catalogs[locale];
}
