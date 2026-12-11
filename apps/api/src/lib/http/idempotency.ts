import "server-only";
import { idempotencyKeySchema } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "./route";
import type { HandlerResult } from "./response";

async function sha256(text: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Idempotent execution for financial mutations. The client sends an `Idempotency-Key`
 * header; replays with the same key and payload return the stored response, a different
 * payload is rejected, and concurrent duplicates are serialized by the unique key.
 * Keys are scoped per user and endpoint and expire after 24 hours.
 */
export async function withIdempotency(
  ctx: AuthedContext,
  scope: string,
  payload: unknown,
  run: () => Promise<HandlerResult>,
): Promise<HandlerResult> {
  const parsedKey = idempotencyKeySchema.safeParse(ctx.request.headers.get("idempotency-key"));
  if (!parsedKey.success) {
    throw new AppError("BAD_REQUEST", "L'en-tête Idempotency-Key est requis pour cette opération.");
  }
  const key = parsedKey.data;
  const requestHash = await sha256(JSON.stringify(payload ?? null));

  const existing = await ctx.db
    .from("idempotency_keys")
    .select("request_hash, response_status, response_body, locked_until, expires_at")
    .eq("user_id", ctx.user.id)
    .eq("scope", scope)
    .eq("key", key)
    .maybeSingle();
  if (existing.error) throw existing.error;

  const inProgress = () =>
    new AppError("CONFLICT", "Une requête identique est déjà en cours de traitement.");

  if (existing.data) {
    if (new Date(existing.data.expires_at) > new Date()) {
      if (existing.data.request_hash !== requestHash) throw new AppError("IDEMPOTENCY_CONFLICT");
      if (existing.data.response_status !== null) {
        return {
          status: existing.data.response_status,
          body: existing.data.response_body,
          headers: { "Idempotent-Replayed": "true" },
        };
      }
      throw inProgress();
    }
    await ctx.db
      .from("idempotency_keys")
      .delete()
      .eq("user_id", ctx.user.id)
      .eq("scope", scope)
      .eq("key", key);
  }

  // Plain insert: the unique (user_id, scope, key) constraint guarantees that only one
  // of several concurrent identical requests proceeds.
  const claim = await ctx.db.from("idempotency_keys").insert({
    user_id: ctx.user.id,
    scope,
    key,
    request_hash: requestHash,
    locked_until: new Date(Date.now() + 60_000).toISOString(),
    expires_at: new Date(Date.now() + 24 * 3600_000).toISOString(),
  });
  if (claim.error) {
    if (claim.error.code === "23505") throw inProgress();
    throw claim.error;
  }

  try {
    const result = await run();
    if (result.status < 500) {
      await ctx.db
        .from("idempotency_keys")
        .update({
          response_status: result.status,
          response_body: result.body as never,
          locked_until: null,
        })
        .eq("user_id", ctx.user.id)
        .eq("scope", scope)
        .eq("key", key);
    }
    return result;
  } catch (error) {
    // Failed attempts release the key so the client can retry with the same key.
    await ctx.db
      .from("idempotency_keys")
      .delete()
      .eq("user_id", ctx.user.id)
      .eq("scope", scope)
      .eq("key", key);
    throw error;
  }
}
