import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "./generated/database.types";

export type * from "./types";
export type DbClient = SupabaseClient<Database>;

type DatabaseConfig = {
  url: string;
  publishableKey: string;
  secretKey?: string;
};

const noSession = { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false };

/**
 * Client bound to an authenticated user's access token. Every query runs as the
 * `authenticated` role with that user's JWT, so Row Level Security always applies.
 * This is the client used for all regular business operations.
 */
export function createUserClient(
  config: DatabaseConfig,
  accessToken: string,
  requestId?: string,
): DbClient {
  return createClient<Database>(config.url, config.publishableKey, {
    auth: noSession,
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        ...(requestId ? { "x-request-id": requestId } : {}),
      },
    },
  });
}

/**
 * Privileged client (bypasses RLS). Reserved for operations that genuinely require it:
 * Stripe webhooks, outbox processing, rate limiting, invitation previews and audited
 * platform administration. Never use it to work around a missing RLS policy.
 */
export function createServiceClient(config: DatabaseConfig): DbClient {
  if (!config.secretKey) {
    throw new Error("SUPABASE_SECRET_KEY is required for privileged operations");
  }
  return createClient<Database>(config.url, config.secretKey, { auth: noSession });
}

/** Anonymous client, used only to verify JWTs (auth.getClaims) — never for data access. */
export function createAuthVerifierClient(config: DatabaseConfig) {
  return createClient<Database>(config.url, config.publishableKey, { auth: noSession });
}
