import "server-only";
import { createHmac } from "node:crypto";
import type { ProspectingEnvironment, ProspectingSettings } from "@reffo/types";
import { env } from "@/config/env";
import { BUILT_IN_COPY_PROMPT } from "./copywriting";
import { imapConfigured } from "./inbox";
import { smtpConfigured } from "./mailer";
import { sha256 } from "./normalize";
import { BUILT_IN_QUALIFICATION_PROMPT } from "./qualify";
import { check, db } from "./store";

/**
 * Every condition required before a single real e-mail can leave. Real sending needs the
 * environment (AGENT_ENABLED=true, AGENT_DRY_RUN=false), the admin settings, the provider
 * authorization and a running campaign: any missing piece keeps the agent in simulation.
 */
export function liveSendingBlockers(settings: ProspectingSettings): string[] {
  const e = env();
  const blockers: string[] = [];
  if (!e.AGENT_ENABLED) blockers.push("AGENT_ENABLED n'est pas à true sur le serveur.");
  if (e.AGENT_DRY_RUN) blockers.push("AGENT_DRY_RUN est à true sur le serveur (simulation forcée).");
  if (!settings.agentEnabled) blockers.push("L'agent est désactivé dans la configuration.");
  if (settings.dryRun) blockers.push("Le mode simulation est activé dans la configuration.");
  if (!settings.sendingAuthorized) {
    blockers.push("Les conditions d'usage de la boîte e-mail (OVH) pour la prospection n'ont pas été validées.");
  }
  if (!smtpConfigured()) blockers.push("SMTP non configuré (SMTP_HOST, SMTP_USER, SMTP_PASSWORD, SMTP_FROM).");
  if (!e.CRON_SECRET) blockers.push("CRON_SECRET manquant : les tâches planifiées ne peuvent pas s'exécuter.");
  if (settings.suspendedReason) blockers.push(`Agent suspendu : ${settings.suspendedReason}`);
  return blockers;
}

export function environmentView(settings: ProspectingSettings): ProspectingEnvironment {
  const e = env();
  const blockers = liveSendingBlockers(settings);
  if (!e.GROQ_API_KEY) blockers.push("GROQ_API_KEY manquante : la qualification et la rédaction sont impossibles.");
  return {
    agentEnabled: e.AGENT_ENABLED,
    dryRun: e.AGENT_DRY_RUN,
    dailyEmailCeiling: e.AGENT_DAILY_EMAIL_LIMIT,
    campaignEmailCeiling: e.AGENT_CAMPAIGN_EMAIL_LIMIT,
    braveDailyCeiling: e.BRAVE_DAILY_REQUEST_LIMIT,
    braveMonthlyCeiling: e.BRAVE_MONTHLY_REQUEST_LIMIT,
    braveCampaignCeiling: e.BRAVE_CAMPAIGN_REQUEST_LIMIT,
    groqConfigured: Boolean(e.GROQ_API_KEY),
    braveConfigured: Boolean(e.BRAVE_API_KEY) && e.BRAVE_ENABLED,
    smtpConfigured: smtpConfigured(),
    imapConfigured: imapConfigured(),
    posthogConfigured: Boolean(e.POSTHOG_API_KEY),
    liveSendingPossible: liveSendingBlockers(settings).length === 0,
    blockers,
  };
}

/** Effective caps: the lowest of the campaign, the settings and the server ceilings. */
export function effectiveTotalLimit(campaignTotal: number, settings: ProspectingSettings) {
  return Math.min(campaignTotal, settings.campaignEmailLimit, env().AGENT_CAMPAIGN_EMAIL_LIMIT);
}

export function effectiveMinScore(settings: ProspectingSettings) {
  return Math.max(settings.minScore, env().AGENT_MIN_LEAD_SCORE);
}

/** Opt-out token derived from the e-mail id; only its hash is stored. */
export function unsubscribeToken(emailId: string) {
  const secret = env().CRON_SECRET ?? env().SUPABASE_SECRET_KEY;
  return createHmac("sha256", `prospecting-unsubscribe:${secret}`).update(emailId).digest("base64url");
}
export const unsubscribeTokenHash = (token: string) => sha256(`unsubscribe:${token}`);

/** Site-visit token carried by the message link (`rid`); only its hash is stored. */
export function visitToken(emailId: string) {
  const secret = env().CRON_SECRET ?? env().SUPABASE_SECRET_KEY;
  return createHmac("sha256", `prospecting-visit:${secret}`).update(emailId).digest("base64url").slice(0, 22);
}
export const visitTokenHash = (token: string) => sha256(`visit:${token}`);

/** `apiOrigin` comes from the scheduled request itself (the URL stored in Vault). */
export function unsubscribeUrl(apiOrigin: string, token: string) {
  return new URL(`/v1/prospecting/unsubscribe/${token}`, apiOrigin).toString();
}

export const BUILT_IN_PROMPTS = {
  qualification: BUILT_IN_QUALIFICATION_PROMPT,
  copywriting: BUILT_IN_COPY_PROMPT,
} as const;

/** Active prompt version, or the built-in prompt while none is active. */
export async function activePrompt(kind: "qualification" | "copywriting") {
  const { data } = await db()
    .from("prospecting_prompt_versions")
    .select("id, content")
    .eq("kind", kind)
    .eq("is_active", true)
    .maybeSingle();
  return data ? { content: data.content, versionId: data.id } : { content: BUILT_IN_PROMPTS[kind], versionId: null };
}

export async function suppressed(hashes: { kind: "email" | "domain" | "siren"; hash: string }[]) {
  if (hashes.length === 0) return false;
  const rows = check(
    await db()
      .from("prospecting_suppressions")
      .select("kind, value_hash")
      .in("value_hash", hashes.map((h) => h.hash)),
  );
  return rows.some((r) => hashes.some((h) => h.kind === r.kind && h.hash === r.value_hash));
}
