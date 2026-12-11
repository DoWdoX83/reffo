import "server-only";
import { createServiceClient } from "@reffo/database";
import { databaseConfig, env } from "@/config/env";
import { AppError } from "@/errors/app-error";
import type { Logger } from "@/lib/logger";

/**
 * Distributed fixed-window rate limiting backed by PostgreSQL
 * (public.rate_limit_consume, callable by the service role only). Works across every
 * serverless instance without any paid infrastructure.
 */
export const RATE_LIMITS = {
  /** Authenticated reads and writes, per user. */
  default: { limit: 600, windowSeconds: 60 },
  /** Mutations, per user. */
  write: { limit: 120, windowSeconds: 60 },
  /** Sensitive endpoints (invitation preview/accept, organization creation), per IP + user. */
  sensitive: { limit: 20, windowSeconds: 60 },
  /** Unauthenticated public endpoints, per IP. */
  public: { limit: 60, windowSeconds: 60 },
} as const;

export type RateLimitPolicy = keyof typeof RATE_LIMITS;

let client: ReturnType<typeof createServiceClient> | undefined;

export function clientIp(request: Request): string {
  // On Vercel, x-forwarded-for is set by the platform edge (first entry = client).
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "unknown";
}

export type RateLimitResult = { limit: number; remaining: number; resetAt: Date } | null;

export async function enforceRateLimit(
  policy: RateLimitPolicy,
  subject: string,
  routeKey: string,
  log: Logger,
): Promise<RateLimitResult> {
  if (env().RATE_LIMIT_DISABLED) return null;
  const { limit, windowSeconds } = RATE_LIMITS[policy];
  client ??= createServiceClient(databaseConfig());

  const { data, error } = await client.rpc("rate_limit_consume", {
    p_key: `${policy}:${routeKey}:${subject}`,
    p_limit: limit,
    p_window_seconds: windowSeconds,
  });

  if (error || !data?.[0]) {
    // Fail open for availability, but make it visible.
    log.warn("rate_limit.unavailable", { policy, error: error?.message });
    return null;
  }
  const row = data[0];
  const result = { limit, remaining: row.remaining, resetAt: new Date(row.reset_at) };
  if (!row.allowed) {
    const error = new AppError("RATE_LIMITED");
    Object.assign(error, { rateLimit: result });
    throw error;
  }
  return result;
}
