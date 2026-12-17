import "server-only";
import { env } from "@/config/env";
import type { Logger } from "@/lib/logger";

type Properties = Record<string, string | number | boolean | null>;

/** Keys that may carry personal data: dropped whatever the caller passes. */
const FORBIDDEN_KEYS = /email|mail|name|nom|phone|tel|address|adresse|siren|siret|ip|user_agent|url|domain/i;

export function sanitizeProperties(properties: Properties): Properties {
  return Object.fromEntries(
    Object.entries(properties).filter(
      ([key, value]) =>
        !FORBIDDEN_KEYS.test(key) && !(typeof value === "string" && /@|https?:\/\//.test(value)),
    ),
  );
}

/**
 * Server-side PostHog event (no cookie, no device storage). `distinctId` must be an opaque
 * identifier (campaign, organization id): never an e-mail or a name. No-op without a key.
 */
export async function capture(event: string, distinctId: string, properties: Properties, log?: Logger) {
  const key = env().POSTHOG_API_KEY;
  if (!key) return;
  try {
    await fetch(new URL("/i/v0/e/", env().POSTHOG_HOST), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: key,
        event,
        distinct_id: distinctId,
        properties: { ...sanitizeProperties(properties), $process_person_profile: false, environment: env().REFFO_ENV },
        timestamp: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(3_000),
    });
  } catch (error) {
    log?.warn("analytics.failed", { event, cause: String((error as Error)?.message ?? error) });
  }
}
