import "server-only";
import { randomUUID } from "node:crypto";
import type { ProspectSector, ProspectVariant, ProspectingSettings } from "@reffo/types";
import { LEGAL_PATHS } from "@reffo/utils";
import { env } from "@/config/env";
import { capture } from "@/lib/analytics";
import type { Logger } from "@/lib/logger";
import { syncOutreachSubscriptions } from "./attribution";
import { CTA_PLACEHOLDER } from "./config";
import {
  allowedVariants,
  composeHtml,
  composeMessage,
  copyOutputSchema,
  copyUserMessage,
  normalizeCompanyName,
  pickVariant,
  trackedUrl,
  validateCopy,
} from "./copywriting";
import { type Evidence, enrichCompany, pickEmail } from "./enrich";
import { GroqOutputError, GroqUnavailableError, groqJson } from "./groq";
import {
  activePrompt,
  effectiveMinScore,
  effectiveTotalLimit,
  liveSendingBlockers,
  suppressed,
  unsubscribeToken,
  unsubscribeTokenHash,
  unsubscribeUrl,
  visitToken,
  visitTokenHash,
} from "./guards";
import { copyToSent, imapConfigured, readInbox } from "./inbox";
import { sendOutreach } from "./mailer";
import { normalizeDomain, suppressionHash } from "./normalize";
import {
  type DiscoveredCompany,
  type DiscoveryCursor,
  ProviderStopError,
  braveFinder,
  providerUsable,
  rechercheEntreprises,
  sizeLabel,
} from "./providers";
import {
  type QualificationInput,
  type QualificationOutput,
  decide,
  maxReachableScore,
  qualificationOutputSchema,
  qualificationUserMessage,
  scoreProspect,
  MANUAL_REVIEW_BAND,
} from "./qualify";
import {
  dailyCap,
  inSendWindow,
  localTime,
  remainingTicks,
  sendsForTick,
  workingDayIndex,
} from "./schedule";
import {
  type CampaignRow,
  type CompanyRow,
  type EmailRow,
  activeCampaign,
  check,
  db,
  loadSettings,
  loadSettingsRow,
  logEvent,
  rowsOf,
  suspendAgent,
} from "./store";

const TICK_BUDGET_MS = 45_000;
const RUN_STALE_SECONDS = 180;
const SECTORS: ProspectSector[] = ["insurance", "credit"];
const BACKLOG_TARGET = 30;
const STALE_SENDING_MINUTES = 15;

type Summary = Record<string, unknown>;
type Ctx = {
  log: Logger;
  settings: ProspectingSettings;
  campaign: CampaignRow | null;
  deadline: number;
  apiOrigin: string;
  summary: Summary;
  now: Date;
};

const timeLeft = (ctx: Ctx, needMs = 5_000) => Date.now() + needMs < ctx.deadline;
const bump = (summary: Summary, key: string, by = 1) => {
  summary[key] = (Number(summary[key]) || 0) + by;
};

type Registry = { names?: string[]; people?: string[] };
const registryOf = (row: CompanyRow): Registry => ((row.signals as { registry?: Registry } | null)?.registry ?? {});

// ---------------------------------------------------------------------------
// Entry point (cron or "run now")
// ---------------------------------------------------------------------------

export async function runTick(log: Logger, options: { apiOrigin: string; manual?: boolean }) {
  const runId = check(await db().rpc("prospecting_acquire_run", { p_job: "tick", p_stale_seconds: RUN_STALE_SECONDS }));
  if (!runId) return { skipped: "already_running" };

  const summary: Summary = { manual: Boolean(options.manual) };
  let status: "succeeded" | "failed" | "skipped" = "succeeded";
  let error: string | null = null;
  let campaign: CampaignRow | null = null;
  try {
    const settings = await loadSettings();
    campaign = await activeCampaign();
    const ctx: Ctx = {
      log,
      settings,
      campaign,
      deadline: Date.now() + TICK_BUDGET_MS,
      apiOrigin: options.apiOrigin,
      summary,
      now: new Date(),
    };
    await maintenance(ctx);
    campaign = ctx.campaign = await activeCampaign();

    if (!settings.agentEnabled || !env().AGENT_ENABLED) {
      status = "skipped";
      summary.reason = !env().AGENT_ENABLED ? "AGENT_ENABLED=false" : "agent désactivé";
    } else {
      const local = localTime(ctx.now, settings.timezone);
      if (imapConfigured() && (options.manual || local.minute < 10 || (local.minute >= 30 && local.minute < 40))) {
        await processInbox(ctx);
      }
      if (settings.suspendedReason) {
        status = "skipped";
        summary.reason = `suspendu : ${settings.suspendedReason}`;
      } else if (!settings.workingDays.includes(local.weekday)) {
        status = "skipped";
        summary.reason = "jour non travaillé";
      } else if (!campaign || campaign.status === "paused") {
        status = "skipped";
        summary.reason = campaign ? "campagne en pause" : "aucune campagne active";
      } else {
        if (campaign.status === "running") await sendStep(ctx, campaign);
        await draftStep(ctx, campaign);
        await qualifyStep(ctx);
        await enrichStep(ctx, campaign);
        await discoverStep(ctx, campaign);
      }
    }
  } catch (e) {
    status = "failed";
    error = String((e as Error)?.message ?? e).slice(0, 1000);
    log.error("prospecting.tick_failed", { cause: error });
  } finally {
    await db().rpc("prospecting_finish_run", {
      p_id: runId,
      p_status: status,
      p_summary: summary as never,
      p_error: error as string,
      p_campaign: (campaign?.id ?? null) as string,
    });
  }
  return { status, summary, error };
}

// ---------------------------------------------------------------------------
// Maintenance: stuck sends, opt-outs, campaign end, retention
// ---------------------------------------------------------------------------

async function maintenance(ctx: Ctx) {
  const staleBefore = new Date(Date.now() - STALE_SENDING_MINUTES * 60_000).toISOString();
  const stuck = check(await db().from("prospecting_emails").select("id").eq("status", "sending").lt("claimed_at", staleBefore));
  for (const row of stuck) {
    await db().rpc("prospecting_complete_email", {
      p_email: row.id,
      p_day: localTime(ctx.now, ctx.settings.timezone).date,
      p_outcome: "ambiguous",
      p_message_id: null as unknown as string,
      p_error: "envoi interrompu : résultat inconnu, jamais renvoyé automatiquement",
    });
    bump(ctx.summary, "stuckSends");
  }

  await blockSuppressedQueue(ctx);

  const campaign = ctx.campaign;
  if (campaign && (campaign.status === "running" || campaign.status === "paused")) {
    const today = localTime(ctx.now, ctx.settings.timezone).date;
    const total = effectiveTotalLimit(campaign.total_limit, ctx.settings);
    const reason = today > campaign.ends_on ? "fin des jours ouvrés prévus" : campaign.sent_count >= total ? "plafond global atteint" : null;
    if (reason) {
      check(
        await db()
          .from("prospecting_campaigns")
          .update({ status: "completed", completed_at: new Date().toISOString(), stop_reason: reason })
          .eq("id", campaign.id)
          .in("status", ["running", "paused"]),
      );
      // Drafts that will never be sent leave the queue.
      check(
        await db()
          .from("prospecting_emails")
          .update({ status: "blocked", error: `campagne terminée : ${reason}` })
          .eq("campaign_id", campaign.id)
          .in("status", ["draft", "to_review", "approved", "scheduled"]),
      );
      ctx.summary.campaignCompleted = reason;
      ctx.log.info("prospecting.campaign_completed", { campaignId: campaign.id, reason });
    }
  }

  const local = localTime(ctx.now, ctx.settings.timezone);
  if (local.minute < 10) ctx.summary.newSubscriptions = await syncOutreachSubscriptions(ctx.log);
  if (local.hour === 3 && local.minute < 10) await retention(ctx);
}

/** Approved e-mails whose recipient opted out in the meantime never leave. */
async function blockSuppressedQueue(ctx: Ctx) {
  const queued = check(
    await db()
      .from("prospecting_emails")
      .select("id, campaign_id, prospecting_contacts(email), prospecting_companies(siren, domain)")
      .in("status", ["draft", "to_review", "approved", "scheduled"])
      .limit(500),
  );
  for (const row of queued) {
    const email = (row.prospecting_contacts as { email: string } | null)?.email;
    const company = row.prospecting_companies as { siren: string; domain: string | null } | null;
    const hashes = [
      ...(email ? [{ kind: "email" as const, hash: suppressionHash.email(email) }] : []),
      ...(company?.domain ? [{ kind: "domain" as const, hash: suppressionHash.domain(company.domain) }] : []),
      ...(company ? [{ kind: "siren" as const, hash: suppressionHash.siren(company.siren) }] : []),
    ];
    if (await suppressed(hashes)) {
      check(await db().from("prospecting_emails").update({ status: "blocked", error: "destinataire opposé" }).eq("id", row.id));
      await logEvent("blocked", row.id, row.campaign_id, { reason: "suppression" });
      bump(ctx.summary, "blocked");
    }
  }
}

/** GDPR retention: unqualified companies after 6 months, contacted ones 3 years after the last action. */
async function retention(ctx: Ctx) {
  const sixMonths = new Date(Date.now() - 183 * 86_400_000).toISOString();
  const threeYears = new Date(Date.now() - 3 * 365 * 86_400_000).toISOString();
  const ninetyDays = new Date(Date.now() - 90 * 86_400_000).toISOString();
  const a = await db()
    .from("prospecting_companies")
    .delete({ count: "exact" })
    .in("status", ["discovered", "no_website", "enriched", "rejected", "excluded", "manual_review", "qualified"])
    .is("contacted_at", null)
    .lt("discovered_at", sixMonths);
  const b = await db().from("prospecting_companies").delete({ count: "exact" }).lt("last_action_at", threeYears);
  await db().from("prospecting_job_runs").delete().lt("started_at", ninetyDays);
  ctx.summary.retention = { unqualified: a.count ?? 0, expired: b.count ?? 0 };
}

// ---------------------------------------------------------------------------
// Sending
// ---------------------------------------------------------------------------

export function sectorCaps(cap: number, quotas: Record<ProspectSector, number>) {
  const total = (quotas.insurance ?? 0) + (quotas.credit ?? 0);
  if (total <= 0) return { insurance: 0, credit: 0 };
  return {
    insurance: Math.min(quotas.insurance ?? 0, Math.ceil((cap * (quotas.insurance ?? 0)) / total)),
    credit: Math.min(quotas.credit ?? 0, Math.ceil((cap * (quotas.credit ?? 0)) / total)),
  };
}

async function sendStep(ctx: Ctx, campaign: CampaignRow) {
  const { settings } = ctx;
  const blockers = liveSendingBlockers(settings);
  if (blockers.length) {
    ctx.summary.sendBlocked = blockers;
    return;
  }
  if (!inSendWindow(ctx.now, settings.timezone, settings.workingDays, settings.sendStartHour, settings.sendEndHour)) {
    ctx.summary.send = "hors plage d'envoi";
    return;
  }
  const local = localTime(ctx.now, settings.timezone);
  const dayIndex = workingDayIndex(campaign.starts_on, local.date, settings.workingDays);
  if (dayIndex < 0 || dayIndex >= campaign.working_days_count) {
    ctx.summary.send = "hors des jours de la campagne";
    return;
  }
  if (campaign.sent_count >= effectiveTotalLimit(campaign.total_limit, settings)) return;
  const cap = dailyCap(campaign.ramp_up, dayIndex, campaign.daily_limit, settings.dailyEmailLimit, env().AGENT_DAILY_EMAIL_LIMIT);
  const caps = sectorCaps(cap, campaign.sector_quotas as Record<ProspectSector, number>);
  const { data: counter } = await db()
    .from("prospecting_campaign_days")
    .select("sent")
    .eq("campaign_id", campaign.id)
    .eq("day", local.date)
    .maybeSingle();
  const toSend = sendsForTick(cap - (counter?.sent ?? 0), remainingTicks(ctx.now, settings.timezone, settings.sendEndHour));

  for (let i = 0; i < toSend && timeLeft(ctx, 12_000); i += 1) {
    const claimed = rowsOf<EmailRow>(
      await db().rpc("prospecting_claim_email", {
        p_campaign: campaign.id,
        p_day: local.date,
        p_daily_cap: cap,
        p_sector_caps: caps,
      }),
    );
    const email = claimed?.[0];
    if (!email) break;
    await sendClaimed(ctx, campaign, email, local.date);
  }
}

async function sendClaimed(ctx: Ctx, campaign: CampaignRow, email: { id: string; contact_id: string; company_id: string; subject: string; body: string; variant: string; sector: string }, day: string) {
  const [contact, company] = await Promise.all([
    db().from("prospecting_contacts").select("email").eq("id", email.contact_id).single(),
    db().from("prospecting_companies").select("website_url").eq("id", email.company_id).single(),
  ]);
  const to = contact.data?.email;
  const complete = (outcome: "sent" | "failed" | "ambiguous", messageId: string | null, error: string | null) =>
    db().rpc("prospecting_complete_email", {
      p_email: email.id,
      p_day: day,
      p_outcome: outcome,
      p_message_id: messageId as string,
      p_error: error as string,
    });
  if (!to) {
    await complete("failed", null, "contact introuvable");
    return;
  }
  const sector = email.sector as ProspectSector;
  const variant = email.variant as ProspectVariant;
  const token = unsubscribeToken(email.id);
  const optOut = unsubscribeUrl(ctx.apiOrigin, token);
  const visit = visitToken(email.id);
  const { error: visitError } = await db().from("prospecting_emails").update({ visit_token_hash: visitTokenHash(visit) }).eq("id", email.id);
  if (visitError) ctx.log.warn("prospecting.visit_token_failed", { error: visitError.message });
  const compose = {
    body: email.body,
    ctaUrl: trackedUrl(env().REFFO_URL, campaign.slug, variant, sector, visitError ? undefined : visit),
    unsubscribeUrl: optOut,
    privacyUrl: new URL(LEGAL_PATHS.privacy, env().REFFO_URL).toString(),
    sector,
    website: company.data?.website_url ? normalizeDomain(company.data.website_url) : null,
  };
  const result = await sendOutreach({
    emailId: email.id,
    to,
    subject: email.subject,
    text: composeMessage(compose),
    html: composeHtml(compose, env().REFFO_URL),
    unsubscribeUrl: optOut,
  });
  const props = { campaign: campaign.slug, variant, sector };
  if (result.outcome === "sent") {
    await complete("sent", result.messageId, null);
    bump(ctx.summary, "sent");
    if (result.raw) await copyToSent(result.raw, ctx.log);
    void capture("outreach_email_sent", `campaign:${campaign.slug}`, props, ctx.log);
    return;
  }
  if (result.outcome === "ambiguous") {
    await complete("ambiguous", result.messageId, result.error);
    bump(ctx.summary, "ambiguous");
    void capture("outreach_email_failed", `campaign:${campaign.slug}`, { ...props, ambiguous: true }, ctx.log);
    return;
  }
  await complete("failed", null, result.error);
  bump(ctx.summary, "failed");
  void capture("outreach_email_failed", `campaign:${campaign.slug}`, { ...props, ambiguous: false }, ctx.log);
  if (result.bounce) {
    await addSuppression("email", to, "bounce");
    void capture("outreach_email_bounced", `campaign:${campaign.slug}`, props, ctx.log);
  }
  if (result.auth) await suspendAgent("SMTP : authentification refusée. Vérifiez SMTP_USER et SMTP_PASSWORD.");
  if (result.deliverability) await pauseForDeliverability(campaign.id, `refus du serveur : ${result.error}`);
}

export async function addSuppression(kind: "email" | "domain" | "siren", value: string, reason: "unsubscribe" | "opposition" | "bounce" | "complaint" | "manual" | "erasure") {
  await db()
    .from("prospecting_suppressions")
    .upsert({ kind, value_hash: suppressionHash[kind](value), reason }, { onConflict: "kind,value_hash", ignoreDuplicates: true });
}

async function pauseForDeliverability(campaignId: string, reason: string) {
  await db().from("prospecting_campaigns").update({ status: "paused", stop_reason: reason.slice(0, 300) }).eq("id", campaignId).eq("status", "running");
  await suspendAgent(`Délivrabilité : ${reason}`.slice(0, 500));
}

// ---------------------------------------------------------------------------
// Inbox: replies, opt-outs and bounces (read-only, never answered)
// ---------------------------------------------------------------------------

async function processInbox(ctx: Ctx) {
  const { data: last } = await db()
    .from("prospecting_job_runs")
    .select("summary")
    .eq("job", "tick")
    .eq("status", "succeeded")
    .not("summary->inboxLastUid", "is", null)
    .order("started_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const sinceUid = Number((last?.summary as { inboxLastUid?: number } | null)?.inboxLastUid ?? 0);
  try {
    const { messages, lastUid } = await readInbox(sinceUid, new Date(Date.now() - 7 * 86_400_000), ctx.log);
    ctx.summary.inboxLastUid = lastUid;
    for (const message of messages) {
      const email = await matchEmail(message.inReplyTo, message.references, message.from, message.bounced);
      if (!email) continue;
      const campaignSlug = await campaignSlugOf(email.campaign_id);
      const props = { campaign: campaignSlug, variant: email.variant, sector: email.sector };
      if (message.kind === "bounce") {
        check(await db().from("prospecting_emails").update({ status: "failed", failure_kind: "definite", error: "rebond (adresse invalide)", bounced_at: new Date().toISOString() }).eq("id", email.id).in("status", ["sent"]));
        await addSuppression("email", email.recipient, "bounce");
        await logEvent("bounced", email.id, email.campaign_id);
        void capture("outreach_email_bounced", `campaign:${campaignSlug}`, props, ctx.log);
        bump(ctx.summary, "bounces");
      } else if (message.kind === "unsubscribe") {
        await unsubscribeEmail(email.id, "reply");
        void capture("outreach_email_unsubscribed", `campaign:${campaignSlug}`, props, ctx.log);
        bump(ctx.summary, "unsubscribes");
      } else {
        check(await db().from("prospecting_emails").update({ status: "replied", replied_at: new Date().toISOString() }).eq("id", email.id).in("status", ["sent"]));
        await db().from("prospecting_companies").update({ last_action: "replied", last_action_at: new Date().toISOString() }).eq("id", email.company_id);
        await logEvent("replied", email.id, email.campaign_id);
        void capture("outreach_email_replied", `campaign:${campaignSlug}`, props, ctx.log);
        bump(ctx.summary, "replies");
      }
    }
    await checkBounceRate(ctx);
  } catch (error) {
    ctx.summary.inboxError = String((error as Error)?.message ?? error).slice(0, 300);
  }
}

async function campaignSlugOf(id: string) {
  const { data } = await db().from("prospecting_campaigns").select("slug").eq("id", id).maybeSingle();
  return data?.slug ?? "unknown";
}

type MatchedEmail = { id: string; campaign_id: string; company_id: string; variant: string; sector: string; recipient: string };

async function matchEmail(inReplyTo: string | null, references: string[], from: string | null, bounced: { messageIds: string[]; recipients: string[] }): Promise<MatchedEmail | null> {
  const ids = [...new Set([inReplyTo, ...references, ...bounced.messageIds].filter((v): v is string => Boolean(v)))].slice(0, 30);
  const select = "id, campaign_id, company_id, variant, sector, prospecting_contacts!inner(email)";
  const map = (row: { id: string; campaign_id: string; company_id: string; variant: string; sector: string; prospecting_contacts: unknown }) => ({
    id: row.id,
    campaign_id: row.campaign_id,
    company_id: row.company_id,
    variant: row.variant,
    sector: row.sector,
    recipient: (row.prospecting_contacts as { email: string }).email,
  });
  if (ids.length) {
    const { data } = await db().from("prospecting_emails").select(select).in("message_id", ids).limit(1);
    if (data?.[0]) return map(data[0]);
  }
  for (const address of [...bounced.recipients, ...(bounced.messageIds.length ? [] : from ? [from] : [])]) {
    const { data } = await db()
      .from("prospecting_emails")
      .select(select)
      .eq("prospecting_contacts.email", address)
      .in("status", ["sent", "replied"])
      .order("sent_at", { ascending: false })
      .limit(1);
    if (data?.[0]) return map(data[0]);
  }
  return null;
}

/** Opt-out: the e-mail is marked, the address and the company domain join the opposition list. */
export async function unsubscribeEmail(emailId: string, channel: "link" | "reply") {
  const { data } = await db()
    .from("prospecting_emails")
    .select("id, campaign_id, status, prospecting_contacts(email), prospecting_companies(domain)")
    .eq("id", emailId)
    .maybeSingle();
  if (!data) return false;
  const email = (data.prospecting_contacts as { email: string } | null)?.email;
  const domain = (data.prospecting_companies as { domain: string | null } | null)?.domain;
  if (email) await addSuppression("email", email, "unsubscribe");
  if (domain) await addSuppression("domain", domain, "unsubscribe");
  if (data.status !== "unsubscribed") {
    await db().from("prospecting_emails").update({ status: "unsubscribed", unsubscribed_at: new Date().toISOString() }).eq("id", emailId);
    await logEvent("unsubscribed", emailId, data.campaign_id, { channel });
  }
  return true;
}

async function checkBounceRate(ctx: Ctx) {
  const campaign = ctx.campaign;
  if (!campaign || campaign.status !== "running") return;
  const sent = await db().from("prospecting_emails").select("id", { count: "exact", head: true }).eq("campaign_id", campaign.id).not("sent_at", "is", null);
  const bounced = await db().from("prospecting_emails").select("id", { count: "exact", head: true }).eq("campaign_id", campaign.id).not("bounced_at", "is", null);
  const s = sent.count ?? 0;
  const b = bounced.count ?? 0;
  if (s >= 20 && b / s > 0.05) {
    await pauseForDeliverability(campaign.id, `taux de rebond de ${Math.round((b / s) * 100)} % (${b}/${s})`);
  }
}

// ---------------------------------------------------------------------------
// Drafts
// ---------------------------------------------------------------------------

async function draftStep(ctx: Ctx, campaign: CampaignRow) {
  if (!env().GROQ_API_KEY) return;
  const quotas = campaign.sector_quotas as Record<ProspectSector, number>;
  for (const sector of SECTORS) {
    if (!timeLeft(ctx, 15_000)) return;
    const pending = await db()
      .from("prospecting_emails")
      .select("id", { count: "exact", head: true })
      .eq("campaign_id", campaign.id)
      .eq("sector", sector)
      .in("status", ["draft", "to_review", "approved", "scheduled"]);
    // Keep about two days of e-mails ready per sector, not more (AI quota).
    if ((pending.count ?? 0) >= Math.max(2, (quotas[sector] ?? 0) * 2)) continue;
    const companies = rowsOf<CompanyRow>(await db().rpc("prospecting_lease_draft_candidates", { p_sector: sector, p_limit: 2, p_lease_seconds: 120 }));
    for (const company of companies ?? []) {
      if (!timeLeft(ctx, 15_000)) return;
      try {
        await draftFor(ctx, campaign, company);
      } catch (error) {
        if (error instanceof GroqUnavailableError) {
          ctx.summary.groq = error.message;
          return;
        }
        throw error;
      } finally {
        await db().from("prospecting_companies").update({ locked_until: null }).eq("id", company.id);
      }
    }
  }
}

async function draftFor(ctx: Ctx, campaign: CampaignRow, company: CompanyRow) {
  const { settings } = ctx;
  const contacts = check(await db().from("prospecting_contacts").select("*").eq("company_id", company.id));
  const contact = pickEmail(contacts.map((c) => ({ email: c.email, kind: c.kind as "role" | "named", sourceUrl: c.source_url, domainMatch: c.domain_match })));
  const contactRow = contacts.find((c) => c.email === contact?.email);
  const exclude = async (reason: string) => {
    await db().from("prospecting_companies").update({ status: "excluded", status_reason: reason, last_action: "excluded", last_action_at: new Date().toISOString() }).eq("id", company.id);
    bump(ctx.summary, "excluded");
  };
  if (!contactRow) return exclude("aucune adresse");
  const emailDomain = contactRow.email.split("@")[1] ?? "";
  if (
    await suppressed([
      { kind: "email", hash: suppressionHash.email(contactRow.email) },
      { kind: "domain", hash: suppressionHash.domain(emailDomain) },
      ...(company.domain ? [{ kind: "domain" as const, hash: suppressionHash.domain(company.domain) }] : []),
      { kind: "siren", hash: suppressionHash.siren(company.siren) },
    ])
  ) {
    return exclude("liste d'opposition");
  }
  for (const domain of new Set([emailDomain, company.domain].filter((d): d is string => Boolean(d)))) {
    const customer = check(await db().rpc("prospecting_is_customer_domain", { p_domain: domain }));
    if (customer) return exclude("déjà client Reffo");
  }

  const sector = company.sector as ProspectSector;
  const variants = allowedVariants(campaign.variants as ProspectVariant[], settings.trialEnabled, settings.pricingInEmail);
  const used = check(
    await db()
      .from("prospecting_emails")
      .select("variant")
      .eq("campaign_id", campaign.id)
      .eq("sector", sector)
      .gte("created_at", campaign.variants_changed_at),
  );
  const counts: Partial<Record<ProspectVariant, number>> = {};
  for (const row of used) counts[row.variant as ProspectVariant] = (counts[row.variant as ProspectVariant] ?? 0) + 1;
  const variant = pickVariant(variants, counts);

  const personalization = (company.personalization ?? {}) as { hook?: string; needs?: string[] };
  const trialDays = settings.trialEnabled ? settings.trialDays : null;
  const prompt = await activePrompt("copywriting");
  const input = { companyName: company.name, sector, hook: personalization.hook ?? null, needs: personalization.needs ?? [], variant, trialDays, pricing: settings.pricingInEmail };
  const validation = { trialDays, pricing: settings.pricingInEmail, requirePlaceholder: true, companyName: company.name };

  let output: { subject: string; body: string; argument: string } | null = null;
  let errors: string[] = [];
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const feedback = attempt > 0 && errors.length ? `\nCorrige ces problèmes de la version précédente : ${errors.join(" ; ")}.` : "";
    try {
      const { data } = await groqJson({
        model: settings.groqCopyModel,
        system: prompt.content,
        user: copyUserMessage(input) + feedback,
        schema: copyOutputSchema,
        settings,
        maxTokens: 900,
        temperature: 0.6,
      });
      output = normalizeCompanyName(data, company.name);
      errors = validateCopy(output, variant, validation);
      if (errors.length === 0) break;
    } catch (error) {
      if (error instanceof GroqOutputError) {
        errors = [error.message];
        continue;
      }
      throw error;
    }
  }
  if (!output) {
    ctx.summary.draftErrors = errors;
    return;
  }

  const id = randomUUID();
  const autoApprove = campaign.status === "running" && campaign.auto_approve && errors.length === 0;
  const status = errors.length ? "to_review" : campaign.status === "simulation" ? "draft" : autoApprove ? "approved" : "to_review";
  check(
    await db().from("prospecting_emails").insert({
      id,
      campaign_id: campaign.id,
      company_id: company.id,
      contact_id: contactRow.id,
      sector,
      variant,
      subject: output.subject,
      body: output.body.includes(CTA_PLACEHOLDER) ? output.body : `${output.body}\n\n${CTA_PLACEHOLDER}`,
      argument: output.argument,
      model: settings.groqCopyModel,
      prompt_version_id: prompt.versionId,
      validation_errors: errors,
      status,
      approved_at: autoApprove ? new Date().toISOString() : null,
      unsubscribe_token_hash: unsubscribeTokenHash(unsubscribeToken(id)),
    }),
  );
  await db().from("prospecting_companies").update({ last_action: "draft_generated", last_action_at: new Date().toISOString(), attempts: 0 }).eq("id", company.id);
  await logEvent("generated", id, campaign.id, { variant, sector, valid: errors.length === 0 });
  void capture("outreach_email_generated", `campaign:${campaign.slug}`, { campaign: campaign.slug, variant, sector, valid: errors.length === 0 }, ctx.log);
  bump(ctx.summary, "drafts");
}

// ---------------------------------------------------------------------------
// Qualification
// ---------------------------------------------------------------------------

async function qualifyStep(ctx: Ctx) {
  for (let i = 0; i < 2 && timeLeft(ctx, 15_000); i += 1) {
    const leased = rowsOf<CompanyRow>(await db().rpc("prospecting_lease_companies", { p_status: "enriched", p_limit: 2, p_lease_seconds: 120 }));
    if (!leased?.length) return;
    for (const company of leased) {
      if (!timeLeft(ctx, 12_000)) return;
      try {
        await qualify(ctx, company);
      } catch (error) {
        await db().from("prospecting_companies").update({ locked_until: null }).eq("id", company.id);
        if (error instanceof GroqUnavailableError) {
          ctx.summary.groq = error.message;
          return;
        }
        throw error;
      }
    }
  }
}

export async function buildQualificationInput(company: CompanyRow): Promise<{ input: QualificationInput; evidenceUrls: Map<string, string> }> {
  const [sources, contacts] = await Promise.all([
    db().from("prospecting_sources").select("signal, excerpt, url").eq("company_id", company.id).eq("kind", "website").order("fetched_at"),
    db().from("prospecting_contacts").select("email, kind, source_url, domain_match, mx_verified").eq("company_id", company.id),
  ]);
  const evidence: Evidence[] = (sources.data ?? [])
    .filter((s) => s.excerpt && s.signal)
    .map((s, i) => ({ id: `E${i + 1}`, url: s.url, signal: s.signal as Evidence["signal"], excerpt: s.excerpt! }));
  const description = (company.signals as { description?: string } | null)?.description?.trim();
  if (description && description.length >= 15 && company.website_url && !evidence.some((e) => e.excerpt === description)) {
    evidence.push({ id: `E${evidence.length + 1}`, url: company.website_url, signal: company.sector as ProspectSector, excerpt: description });
  }
  const best = pickEmail((contacts.data ?? []).map((c) => ({ email: c.email, kind: c.kind as "role" | "named", sourceUrl: c.source_url, domainMatch: c.domain_match })));
  const bestRow = (contacts.data ?? []).find((c) => c.email === best?.email);
  return {
    input: {
      name: company.name,
      sector: company.sector as ProspectSector,
      nafCode: company.naf_code,
      sizeBracket: company.size_bracket,
      sizeLabel: sizeLabel(company.size_bracket),
      city: company.city,
      description: ((company.signals as { description?: string } | null)?.description ?? null),
      evidence,
      email: bestRow ? { domainMatch: bestRow.domain_match, mxVerified: bestRow.mx_verified } : null,
    },
    evidenceUrls: new Map(evidence.map((e) => [e.id, e.url])),
  };
}

async function qualify(ctx: Ctx, company: CompanyRow) {
  const { settings } = ctx;
  const minScore = effectiveMinScore(settings);
  const { input, evidenceUrls } = await buildQualificationInput(company);

  let ai: QualificationOutput | null = null;
  let tokens: number | null = null;
  let model: string | null = null;
  let promptVersion: string | null = null;
  if (input.email && maxReachableScore(input) >= minScore - MANUAL_REVIEW_BAND) {
    const prompt = await activePrompt("qualification");
    promptVersion = prompt.versionId;
    model = settings.groqQualificationModel;
    try {
      const result = await groqJson({
        model,
        system: prompt.content,
        user: qualificationUserMessage(input),
        schema: qualificationOutputSchema,
        settings,
        maxTokens: 900,
        temperature: 0.1,
      });
      ai = result.data;
      tokens = result.tokens;
    } catch (error) {
      if (!(error instanceof GroqOutputError)) throw error;
    }
  }
  const score = scoreProspect(input, ai);
  const { decision, reasons } = decide(input, ai, score, minScore);
  const hookEvidence = ai?.personalizationHook?.evidence;
  const hook = hookEvidence && input.evidence.some((e) => e.id === hookEvidence) ? ai?.personalizationHook : null;

  check(
    await db().from("prospecting_qualifications").insert({
      company_id: company.id,
      model,
      prompt_version_id: promptVersion,
      tokens,
      ai_output: ai as never,
      score: score.score,
      breakdown: score.breakdown as never,
      decision,
      reasons,
    }),
  );
  const now = new Date().toISOString();
  check(
    await db()
      .from("prospecting_companies")
      .update({
        status: decision,
        status_reason: reasons.join(" · ").slice(0, 500),
        score: score.score,
        score_breakdown: score.breakdown as never,
        score_justification: score.justification.join("\n") || null,
        signals: { ...((company.signals as object) ?? {}), proofs: score.proofs, unproven: score.unproven, activity: ai?.activitySummary ?? null } as never,
        personalization: hook
          ? ({ hook: hook.text, evidenceUrl: evidenceUrls.get(hookEvidence!) ?? null, needs: ai?.needs ?? [] } as never)
          : null,
        qualified_at: now,
        last_action: `qualification_${decision}`,
        last_action_at: now,
        locked_until: null,
        attempts: 0,
      })
      .eq("id", company.id),
  );
  bump(ctx.summary, `qualify_${decision}`);
  if (decision !== "manual_review") {
    void capture(decision === "qualified" ? "prospect_qualified" : "prospect_rejected", company.id, { sector: company.sector, score: score.score }, ctx.log);
  }
  void capture(decision === "rejected" ? "prospect_rejected" : "prospect_qualified", "reffo-prospecting", { sector: company.sector, score: score.score, decision }, ctx.log);
}

// ---------------------------------------------------------------------------
// Enrichment
// ---------------------------------------------------------------------------

async function enrichStep(ctx: Ctx, campaign: CampaignRow) {
  const backlog = await db().from("prospecting_companies").select("id", { count: "exact", head: true }).eq("status", "enriched");
  if ((backlog.count ?? 0) >= 10) return;
  const finder = providerUsable(ctx.settings, "brave") ? braveFinder(ctx.settings) : null;
  const leased = rowsOf<CompanyRow>(await db().rpc("prospecting_lease_companies", { p_status: "discovered", p_limit: 4, p_lease_seconds: 120 }));
  for (const company of leased ?? []) {
    if (!timeLeft(ctx, 15_000)) {
      await db().from("prospecting_companies").update({ locked_until: null }).eq("id", company.id);
      continue;
    }
    await enrich(ctx, campaign, company, finder);
  }
}

async function enrich(ctx: Ctx, campaign: CampaignRow, company: CompanyRow, finder: ReturnType<typeof braveFinder> | null) {
  const now = new Date().toISOString();
  const update = (values: Partial<Omit<CompanyRow, "status_rank">>) =>
    db().from("prospecting_companies").update({ ...values, locked_until: null, last_action_at: now }).eq("id", company.id);

  if (await suppressed([{ kind: "siren", hash: suppressionHash.siren(company.siren) }])) {
    await update({ status: "excluded", status_reason: "liste d'opposition", last_action: "excluded" });
    return;
  }
  const discovered: DiscoveredCompany = {
    siren: company.siren,
    name: company.name,
    names: registryOf(company).names ?? [company.name],
    people: registryOf(company).people ?? [],
    nafCode: company.naf_code ?? "",
    sector: company.sector as ProspectSector,
    sizeBracket: company.size_bracket,
    establishments: company.establishments,
    address: company.address,
    postalCode: company.postal_code,
    city: company.city,
    sourceUrl: "",
    provider: company.source_provider,
  };
  const result = await enrichCompany(discovered, finder, campaign.id, Math.min(ctx.deadline - 5_000, Date.now() + 25_000));
  if (result.outcome !== "ok") {
    await update({
      status: result.outcome === "blocked" ? "excluded" : "no_website",
      status_reason: result.reason,
      last_action: result.outcome === "blocked" ? "site_protected" : "no_website",
      enriched_at: now,
    });
    bump(ctx.summary, `enrich_${result.outcome}`);
    return;
  }
  if (result.domain && (await suppressed([{ kind: "domain", hash: suppressionHash.domain(result.domain) }]))) {
    await update({ status: "excluded", status_reason: "liste d'opposition", last_action: "excluded" });
    return;
  }

  const sources = result.evidence.map((e) => ({ company_id: company.id, kind: "website" as const, provider: "website", url: e.url, signal: e.signal, excerpt: e.excerpt }));
  if (sources.length) check(await db().from("prospecting_sources").insert(sources));
  const best = pickEmail(result.emails);
  if (best) {
    const { error } = await db().from("prospecting_contacts").insert({
      company_id: company.id,
      email: best.email,
      kind: best.kind,
      source_url: best.sourceUrl,
      domain_match: best.domainMatch,
      mx_verified: result.mxVerified,
    });
    if (error && error.code !== "23505") throw error;
  }
  const { error } = await update({
    status: best ? "enriched" : "rejected",
    status_reason: best ? null : "aucune adresse e-mail professionnelle publiée",
    website_url: result.websiteUrl,
    domain: result.domain,
    enriched_at: now,
    attempts: 0,
    signals: { ...((company.signals as object) ?? {}), description: result.description, orias: result.oriasNumber, pages: result.pages, verifiedBy: result.verifiedBy } as never,
    last_action: best ? "enriched" : "no_email",
  });
  if (error?.code === "23505") {
    await update({ status: "excluded", status_reason: "site déjà associé à une autre entreprise", last_action: "duplicate_domain" });
  } else if (error) {
    throw error;
  }
  bump(ctx.summary, best ? "enriched" : "enrich_no_email");
}

// ---------------------------------------------------------------------------
// Discovery
// ---------------------------------------------------------------------------

async function discoverStep(ctx: Ctx, campaign: CampaignRow) {
  if (!providerUsable(ctx.settings, "recherche_entreprises")) {
    ctx.summary.discovery = "aucun fournisseur autorisé";
    return;
  }
  const row = await loadSettingsRow();
  const cursors = { ...((row.discovery_cursor as Record<string, DiscoveryCursor>) ?? {}) };
  for (const sector of SECTORS) {
    if (!timeLeft(ctx, 10_000)) break;
    if (((campaign.sector_quotas as Record<string, number>)[sector] ?? 0) <= 0) continue;
    const backlog = await db().from("prospecting_companies").select("id", { count: "exact", head: true }).eq("sector", sector).in("status", ["discovered", "enriched"]);
    if ((backlog.count ?? 0) >= BACKLOG_TARGET) continue;
    const cursor = cursors[sector] ?? { dep: 0, page: 1 };
    try {
      const { companies, next } = await rechercheEntreprises.discover(sector, cursor);
      cursors[sector] = next;
      let inserted = 0;
      for (const c of companies) {
        if (await suppressed([{ kind: "siren", hash: suppressionHash.siren(c.siren) }])) continue;
        const { data, error } = await db()
          .from("prospecting_companies")
          .upsert(
            {
              siren: c.siren,
              name: c.name,
              naf_code: c.nafCode,
              sector: c.sector,
              size_bracket: c.sizeBracket,
              establishments: c.establishments,
              address: c.address,
              postal_code: c.postalCode,
              city: c.city,
              source_provider: c.provider,
              signals: { registry: { names: c.names, people: c.people } } as never,
              last_action: "discovered",
            },
            { onConflict: "siren", ignoreDuplicates: true },
          )
          .select("id");
        if (error) throw error;
        const id = data?.[0]?.id;
        if (!id) continue;
        inserted += 1;
        await db().from("prospecting_sources").insert({ company_id: id, kind: "registry", provider: c.provider, url: c.sourceUrl, signal: null, excerpt: `NAF ${c.nafCode} · ${sizeLabel(c.sizeBracket)}` });
      }
      bump(ctx.summary, `discovered_${sector}`, inserted);
      if (inserted) void capture("prospect_discovered", "reffo-prospecting", { sector, count: inserted }, ctx.log);
    } catch (error) {
      if (error instanceof ProviderStopError) {
        ctx.summary.discovery = error.message;
        break;
      }
      throw error;
    }
  }
  check(await db().from("prospecting_settings").update({ discovery_cursor: cursors as never }).eq("id", 1));
}
