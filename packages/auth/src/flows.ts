import "server-only";
import { LEGAL_PATHS, LEGAL_VERSION } from "@reffo/utils";
import type { AuthError } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { appOrigin, type AuthApp } from "./config";
import { safeNextPath } from "./redirect";
import { createSupabaseServerClient } from "./server";

import type { FlowResult } from "./flows-types";

export type { FlowResult };

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Adresse e-mail ou mot de passe incorrect.",
  email_not_confirmed: "Confirmez votre adresse e-mail avant de vous connecter.",
  user_already_exists: "Un compte existe déjà avec cette adresse e-mail.",
  email_exists: "Un compte existe déjà avec cette adresse e-mail.",
  weak_password: "Ce mot de passe est trop faible.",
  same_password: "Le nouveau mot de passe doit être différent de l'ancien.",
  over_email_send_rate_limit: "Trop d'e-mails envoyés. Réessayez dans quelques minutes.",
  over_request_rate_limit: "Trop de tentatives. Réessayez dans quelques minutes.",
  signup_disabled: "Les inscriptions sont temporairement fermées.",
  email_address_invalid: "Cette adresse e-mail n'est pas acceptée. Utilisez une adresse valide.",
  email_address_not_authorized:
    "L'envoi d'e-mails vers cette adresse n'est pas encore activé. Réessayez plus tard.",
  validation_failed: "Certaines informations sont invalides.",
  mfa_verification_failed: "Code invalide. Réessayez.",
  mfa_challenge_expired: "Le code a expiré. Réessayez.",
  session_not_found: "Votre session a expiré. Reconnectez-vous.",
};

function fail(error: AuthError | null | undefined): FlowResult {
  const code = error?.code ?? "unknown";
  if (!(code in MESSAGES)) {
    console.warn(`[auth] unmapped error code=${code} status=${error?.status ?? "?"}`);
  }
  return { ok: false, code, message: MESSAGES[code] ?? "Une erreur est survenue. Réessayez." };
}

function callbackUrl(app: AuthApp, next: string) {
  return `${appOrigin(app)}/auth/callback?next=${encodeURIComponent(safeNextPath(next))}`;
}

export async function signInWithPassword(
  app: AuthApp,
  email: string,
  password: string,
): Promise<FlowResult> {
  const supabase = await createSupabaseServerClient(app);
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  return error ? fail(error) : { ok: true };
}

/**
 * Creates an account. `full_name` is display data only; no privilege is ever derived
 * from user metadata. The accepted terms (document, version, date) are kept as consent evidence. The response never reveals whether the e-mail already exists
 * when confirmation is enabled (Supabase returns an obfuscated user).
 */
export async function signUp(
  app: AuthApp,
  input: {
    email: string;
    password: string;
    fullName: string;
    next?: string;
    /** Outreach campaign the person came from (campaign, variant, sector: no personal data). */
    outreach?: { campaign: string; variant?: string; sector?: string };
  },
): Promise<FlowResult> {
  const supabase = await createSupabaseServerClient(app);
  const { data, error } = await supabase.auth.signUp({
    email: input.email,
    password: input.password,
    options: {
      data: {
        full_name: input.fullName,
        terms_document: app === "partner" ? LEGAL_PATHS.partnerTerms : LEGAL_PATHS.companyTerms,
        terms_version: LEGAL_VERSION,
        terms_accepted_at: new Date().toISOString(),
        ...(input.outreach ? { outreach: input.outreach } : {}),
      },
      emailRedirectTo: callbackUrl(app, input.next ?? "/"),
    },
  });
  if (error) return fail(error);
  return { ok: true, needsConfirmation: !data.session };
}

export async function signOut(app: AuthApp) {
  const supabase = await createSupabaseServerClient(app);
  await supabase.auth.signOut({ scope: "local" });
}

/** Always reports success so the form cannot be used to enumerate accounts. */
export async function requestPasswordReset(app: AuthApp, email: string): Promise<FlowResult> {
  const supabase = await createSupabaseServerClient(app);
  const { error } = await supabase.auth.resetPasswordForEmail(email, {
    redirectTo: callbackUrl(app, "/reset-password"),
  });
  if (
    error &&
    (error.code === "over_email_send_rate_limit" || error.code === "over_request_rate_limit")
  ) {
    return fail(error);
  }
  return { ok: true };
}

export async function updatePassword(app: AuthApp, password: string): Promise<FlowResult> {
  const supabase = await createSupabaseServerClient(app);
  const { error } = await supabase.auth.updateUser({ password });
  return error ? fail(error) : { ok: true };
}

export async function resendConfirmation(app: AuthApp, email: string): Promise<FlowResult> {
  const supabase = await createSupabaseServerClient(app);
  const { error } = await supabase.auth.resend({
    type: "signup",
    email,
    options: { emailRedirectTo: callbackUrl(app, "/") },
  });
  if (error && error.code?.startsWith("over_")) return fail(error);
  return { ok: true };
}

const OTP_TYPES = new Set(["signup", "invite", "magiclink", "recovery", "email_change", "email"]);

/**
 * GET /auth/callback — completes e-mail confirmation, password recovery and OAuth:
 * PKCE `code` exchange, or `token_hash` verification for custom e-mail templates.
 */
export function createAuthCallbackHandler(app: AuthApp, errorPath = "/sign-in") {
  return async function GET(request: Request) {
    const url = new URL(request.url);
    const next = safeNextPath(url.searchParams.get("next"));
    const supabase = await createSupabaseServerClient(app);

    const code = url.searchParams.get("code");
    const tokenHash = url.searchParams.get("token_hash");
    const type = url.searchParams.get("type");

    let failed = true;
    if (code) {
      failed = Boolean((await supabase.auth.exchangeCodeForSession(code)).error);
    } else if (tokenHash && type && OTP_TYPES.has(type)) {
      const { error } = await supabase.auth.verifyOtp({
        token_hash: tokenHash,
        type: type as "signup" | "invite" | "magiclink" | "recovery" | "email_change" | "email",
      });
      failed = Boolean(error);
    }

    const target = failed
      ? `${errorPath}?error=link_invalid`
      : type === "recovery"
        ? "/reset-password"
        : next;
    return NextResponse.redirect(new URL(target, appOrigin(app)));
  };
}

// ---------------------------------------------------------------- MFA (TOTP)

export async function mfaStatus(app: AuthApp) {
  const supabase = await createSupabaseServerClient(app);
  const [{ data: aal }, { data: factors }] = await Promise.all([
    supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    supabase.auth.mfa.listFactors(),
  ]);
  const verified = (factors?.totp ?? []).filter((f) => f.status === "verified");
  return {
    currentLevel: aal?.currentLevel ?? null,
    nextLevel: aal?.nextLevel ?? null,
    verifiedFactorId: verified[0]?.id ?? null,
  };
}

export async function enrollTotp(app: AuthApp) {
  const supabase = await createSupabaseServerClient(app);
  // Drop stale unverified factors so a fresh QR code can be issued.
  const { data: factors } = await supabase.auth.mfa.listFactors();
  for (const factor of factors?.all ?? []) {
    if (factor.status === "unverified") await supabase.auth.mfa.unenroll({ factorId: factor.id });
  }
  const { data, error } = await supabase.auth.mfa.enroll({
    factorType: "totp",
    friendlyName: "Reffo admin",
  });
  if (error || !data) return fail(error) as Extract<FlowResult, { ok: false }>;
  return {
    ok: true as const,
    factorId: data.id,
    qrCode: data.totp.qr_code,
    secret: data.totp.secret,
  };
}

export async function verifyTotp(
  app: AuthApp,
  factorId: string,
  code: string,
): Promise<FlowResult> {
  const supabase = await createSupabaseServerClient(app);
  const { error } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
  return error ? fail(error) : { ok: true };
}
