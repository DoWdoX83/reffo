import "server-only";
import { createAuthVerifierClient } from "@reffo/database";
import { databaseConfig, env } from "@/config/env";
import { AppError } from "@/errors/app-error";

export type AuthUser = {
  id: string;
  email: string | null;
  aal: "aal1" | "aal2";
  sessionId: string | null;
  accessToken: string;
};

let verifier: ReturnType<typeof createAuthVerifierClient> | undefined;

function getVerifier() {
  verifier ??= createAuthVerifierClient(databaseConfig());
  return verifier;
}

const BEARER = /^Bearer\s+([A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+)$/;

/**
 * Authenticates a request from its `Authorization: Bearer <access token>` header.
 * The API never reads cookies, which makes it immune to CSRF by construction; the
 * frontends' BFF layers translate their cookie sessions into Bearer tokens.
 *
 * The JWT signature is verified by Supabase Auth (asymmetric keys through the cached
 * JWKS, or the Auth server for legacy symmetric keys); issuer, audience, role and
 * expiry are then checked explicitly.
 */
export async function authenticate(request: Request): Promise<AuthUser | null> {
  const header = request.headers.get("authorization");
  if (!header) return null;
  const token = BEARER.exec(header)?.[1];
  if (!token) throw new AppError("UNAUTHENTICATED");

  // getClaims throws (instead of returning an error) on undecodable tokens.
  const result = await getVerifier()
    .auth.getClaims(token)
    .catch(() => null);
  if (!result || result.error || !result.data?.claims) throw new AppError("UNAUTHENTICATED");
  const { data } = result;

  const claims = data.claims;
  const expectedIssuer = `${env().NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/, "")}/auth/v1`;
  const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
  const now = Math.floor(Date.now() / 1000);

  if (
    claims.iss !== expectedIssuer ||
    !audience.includes("authenticated") ||
    claims.role !== "authenticated" ||
    typeof claims.sub !== "string" ||
    typeof claims.exp !== "number" ||
    claims.exp <= now ||
    claims.is_anonymous === true
  ) {
    throw new AppError("UNAUTHENTICATED");
  }

  return {
    id: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    aal: claims.aal === "aal2" ? "aal2" : "aal1",
    sessionId: typeof claims.session_id === "string" ? claims.session_id : null,
    accessToken: token,
  };
}
