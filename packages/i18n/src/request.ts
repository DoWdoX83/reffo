import { getRequestConfig } from "next-intl/server";
import { DEFAULT_LOCALE, DEFAULT_TIME_ZONE, getMessages } from "./index";

/**
 * Shared next-intl request config (no locale prefix in URLs while only French ships).
 * Each app points its next-intl plugin at a local file re-exporting this default.
 */
export default getRequestConfig(async () => ({
  locale: DEFAULT_LOCALE,
  timeZone: DEFAULT_TIME_ZONE,
  messages: getMessages(DEFAULT_LOCALE),
}));
