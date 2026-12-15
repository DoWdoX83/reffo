import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { createServiceClient, type DbClient } from "@reffo/database";
import type { SignatureChallenge, SignerRole } from "@reffo/types";
import { databaseConfig, env } from "@/config/env";
import { AppError } from "@/errors/app-error";
import { sendEmail } from "@/integrations/email";
import type { AuthedContext } from "@/lib/http/route";

const CODE_TTL_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;
const MAX_CODES_PER_WINDOW = 5;

let client: DbClient | undefined;
export const service = () => (client ??= createServiceClient(databaseConfig()));

function hashCode(contractId: string, code: string) {
  return createHash("sha256").update(`${contractId}:${code}`).digest("hex");
}

function emailHint(email: string) {
  const [local = "", domain = ""] = email.split("@");
  return `${local.slice(0, 2)}***@${domain}`;
}

/** Sends a one-time signing code to the signer's (verified) account e-mail. */
export async function issueChallenge(
  ctx: AuthedContext,
  contract: { id: string; reference: string },
  role: SignerRole,
): Promise<SignatureChallenge> {
  const email = ctx.user.email;
  if (!email) throw new AppError("EMAIL_NOT_VERIFIED");

  const since = new Date(Date.now() - CODE_TTL_MS).toISOString();
  const recent = await service()
    .from("signature_challenges")
    .select("id", { count: "exact", head: true })
    .eq("contract_id", contract.id)
    .eq("user_id", ctx.user.id)
    .gte("created_at", since);
  if (recent.error) throw recent.error;
  if ((recent.count ?? 0) >= MAX_CODES_PER_WINDOW) throw new AppError("RATE_LIMITED");

  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const expiresAt = new Date(Date.now() + CODE_TTL_MS).toISOString();
  const { error } = await service()
    .from("signature_challenges")
    .insert({
      contract_id: contract.id,
      role,
      user_id: ctx.user.id,
      code_hash: hashCode(contract.id, code),
      expires_at: expiresAt,
    });
  if (error) throw error;

  const sent = await sendEmail(
    {
      to: email,
      subject: `Votre code de signature — ${contract.reference}`,
      content: {
        preheader: `Code valable 10 minutes pour signer le contrat ${contract.reference}.`,
        title: "Votre code de signature",
        paragraphs: [`Saisissez ce code sur Reffo pour signer le contrat ${contract.reference}.`],
        code,
        note: "Ce code est valable 10 minutes. Si vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : personne ne pourra signer sans ce code.",
        reason:
          "Vous recevez cet e-mail car une signature de contrat a été demandée depuis votre compte Reffo.",
      },
    },
    ctx.log,
  );
  if (!sent && env().REFFO_ENV === "production") {
    throw new AppError("SERVICE_UNAVAILABLE", "Le code de signature n'a pas pu être envoyé.");
  }
  ctx.log.info("contract.challenge_issued", { role, emailed: sent });
  return { emailHint: emailHint(email), expiresAt, ...(sent ? {} : { devCode: code }) };
}

/** Checks the latest code of the signer; returns when it was verified. */
export async function verifyChallenge(
  ctx: AuthedContext,
  contractId: string,
  role: SignerRole,
  code: string,
): Promise<string> {
  const { data: challenge, error } = await service()
    .from("signature_challenges")
    .select("id, code_hash, attempts, expires_at, consumed_at")
    .eq("contract_id", contractId)
    .eq("role", role)
    .eq("user_id", ctx.user.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  const expired =
    !challenge ||
    challenge.consumed_at !== null ||
    new Date(challenge.expires_at).getTime() <= Date.now() ||
    challenge.attempts >= MAX_ATTEMPTS;
  if (expired) {
    throw new AppError("INVALID_STATE", "Ce code a expiré. Demandez un nouveau code.");
  }

  const expected = Buffer.from(challenge.code_hash, "hex");
  const actual = Buffer.from(hashCode(contractId, code), "hex");
  if (!timingSafeEqual(expected, actual)) {
    await service()
      .from("signature_challenges")
      .update({ attempts: challenge.attempts + 1 })
      .eq("id", challenge.id);
    throw new AppError("VALIDATION_ERROR", "Code incorrect.", [
      { path: "code", message: "Code incorrect." },
    ]);
  }

  const verifiedAt = new Date().toISOString();
  const consumed = await service()
    .from("signature_challenges")
    .update({ consumed_at: verifiedAt })
    .eq("id", challenge.id)
    .is("consumed_at", null)
    .select("id");
  if (consumed.error) throw consumed.error;
  if (!consumed.data?.length) {
    throw new AppError("INVALID_STATE", "Ce code a déjà été utilisé. Demandez un nouveau code.");
  }
  return verifiedAt;
}

/** Records the signature evidence (identity, e-mail, IP, user agent) and advances the contract. */
export async function recordSignature(
  ctx: AuthedContext,
  contractId: string,
  role: SignerRole,
  otpVerifiedAt: string,
) {
  const { data: profile, error: profileError } = await service()
    .from("profiles")
    .select("full_name")
    .eq("id", ctx.user.id)
    .maybeSingle();
  if (profileError) throw profileError;

  const email = ctx.user.email ?? "";
  const forwardedIp = ctx.request.headers.get("x-client-ip")?.trim() ?? "";
  const ip = isIP(forwardedIp) ? forwardedIp : isIP(ctx.ip) ? ctx.ip : null;
  const { error } = await service().rpc("record_contract_signature", {
    p_contract_id: contractId,
    p_role: role,
    p_user_id: ctx.user.id,
    p_signer_name: profile?.full_name?.trim() || email,
    p_signer_email: email,
    p_otp_verified_at: otpVerifiedAt,
    p_ip: ip as string,
    // Frontends call the API from their server and forward the signer's browser.
    p_user_agent: (
      ctx.request.headers.get("x-client-user-agent") ??
      ctx.request.headers.get("user-agent") ??
      ""
    ).slice(0, 500),
  });
  if (error) throw error;
  ctx.log.info("contract.signed", { role });
}
