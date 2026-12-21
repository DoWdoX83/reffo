import "server-only";
import type {
  CampaignStatus,
  OutreachEmail,
  OutreachEmailStatus,
  ProspectDetail,
  ProspectSector,
  ProspectSummary,
  ProspectVariant,
  ProspectingApiUsage,
  ProspectingCampaign,
  ProspectingCampaignDetail,
  ProspectingJobRun,
  ProspectingOverview,
  ProspectingPromptVersion,
  ProspectingSettingsView,
  VariantResult,
} from "@reffo/types";
import type {
  OutreachEmailUpdateInput,
  ProspectingCampaignInput,
  ProspectingCampaignTransitionInput,
  ProspectingCampaignUpdateInput,
  ProspectingPromptInput,
  ProspectingSettingsInput,
} from "@reffo/validation";
import { uuidSchema } from "@reffo/validation";
import { LEGAL_PATHS } from "@reffo/utils";
import { env } from "@/config/env";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import { CTA_PLACEHOLDER } from "./config";
import { type ComposeOptions, composeHtml, composeMessage, trackedUrl, validateCopy } from "./copywriting";
import { groqProvider } from "./groq";
import {
  BUILT_IN_PROMPTS,
  effectiveTotalLimit,
  environmentView,
  liveSendingBlockers,
  unsubscribeToken,
  unsubscribeUrl,
} from "./guards";
import { sendOutreach, verifySmtp } from "./mailer";
import { normalizeDomain } from "./normalize";
import { addSuppression, runTick } from "./pipeline";
import { campaignEndDate, inSendWindow, localTime, nextTick } from "./schedule";
import { type CampaignRow, type EmailRow, type mapSettings, activeCampaign, check, db, loadSettings, logEvent } from "./store";

type Page<T> = { items: T[]; total: number };

/** Example message of the SMTP test (sent to the admin only), in the real template. */
const SAMPLE_BODY = `Bonjour,

Ceci est un exemple de message de prospection, envoyé uniquement à votre adresse pour vérifier la configuration SMTP et le rendu du modèle.

Votre cabinet travaille avec des apporteurs d'affaires : Reffo centralise leurs recommandations, suit chaque affaire et calcule les commissions automatiquement. L'essai gratuit dure 7 jours, sans coordonnées bancaires.

${CTA_PLACEHOLDER}

Je reste disponible par e-mail pour toute question.`;

/** Platform admin check with the caller's JWT; writes require super_admin. */
async function guard(ctx: AuthedContext, write = false) {
  const { error } = await ctx.db.rpc("prospecting_assert_admin", { p_write: write });
  if (error) throw error;
}

function id(raw: string) {
  const parsed = uuidSchema.safeParse(raw);
  if (!parsed.success) throw new AppError("NOT_FOUND");
  return parsed.data;
}

const ACTIVE: CampaignStatus[] = ["simulation", "running", "paused"];
const EMAIL_STATUSES: OutreachEmailStatus[] = [
  "draft", "to_review", "approved", "scheduled", "sending", "sent", "failed", "replied", "unsubscribed", "blocked", "rejected",
];

function mapCampaign(row: CampaignRow): ProspectingCampaign {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    status: row.status as CampaignStatus,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    workingDaysCount: row.working_days_count,
    dailyLimit: row.daily_limit,
    totalLimit: row.total_limit,
    sectorQuotas: row.sector_quotas as Record<ProspectSector, number>,
    rampUp: row.ramp_up,
    variants: row.variants as ProspectVariant[],
    autoApprove: row.auto_approve,
    sentCount: row.sent_count,
    activatedAt: row.activated_at,
    completedAt: row.completed_at,
    stopReason: row.stop_reason,
    createdAt: row.created_at,
  };
}

type EmailWithJoins = EmailRow & {
  prospecting_contacts: { email: string } | null;
  prospecting_companies: { name: string; website_url: string | null } | null;
  prospecting_campaigns: { name: string; slug: string } | null;
};
const EMAIL_SELECT =
  "*, prospecting_contacts(email), prospecting_companies(name, website_url), prospecting_campaigns(name, slug)";

/** Exactly what the recipient would read (the opt-out link is a placeholder until sending). */
function previewOptions(row: EmailWithJoins): ComposeOptions {
  const slug = row.prospecting_campaigns?.slug ?? "campagne";
  return {
    body: row.body,
    ctaUrl: trackedUrl(env().REFFO_URL, slug, row.variant as ProspectVariant, row.sector as ProspectSector),
    unsubscribeUrl: "[lien de désinscription personnel]",
    privacyUrl: new URL(LEGAL_PATHS.privacy, env().REFFO_URL).toString(),
    sector: row.sector as ProspectSector,
    website: row.prospecting_companies?.website_url ? normalizeDomain(row.prospecting_companies.website_url) : null,
  };
}

function preview(row: EmailWithJoins) {
  return composeMessage(previewOptions(row));
}

/** The opt-out link points to the confirmation page of a dummy token: harmless if clicked. */
function previewHtml(row: EmailWithJoins, apiOrigin: string) {
  const options = previewOptions(row);
  return composeHtml({ ...options, unsubscribeUrl: unsubscribeUrl(apiOrigin, "apercu") }, env().REFFO_URL, "embedded");
}

function mapEmail(row: EmailWithJoins): OutreachEmail {
  return {
    id: row.id,
    campaignId: row.campaign_id,
    campaignName: row.prospecting_campaigns?.name ?? null,
    companyId: row.company_id,
    companyName: row.prospecting_companies?.name ?? null,
    recipient: row.prospecting_contacts?.email ?? null,
    sector: row.sector as ProspectSector,
    variant: row.variant as ProspectVariant,
    subject: row.subject,
    body: row.body,
    preview: preview(row),
    argument: row.argument,
    validationErrors: row.validation_errors,
    status: row.status as OutreachEmailStatus,
    failureKind: row.failure_kind as OutreachEmail["failureKind"],
    error: row.error,
    sentAt: row.sent_at,
    visitCount: row.visit_count,
    firstVisitAt: row.first_visit_at,
    lastVisitAt: row.last_visit_at,
    createdAt: row.created_at,
  };
}

function mapProspect(row: {
  id: string; name: string; sector: string; siren: string; website_url: string | null; city: string | null;
  score: number | null; status: string; status_reason: string | null; discovered_at: string;
  last_action: string | null; last_action_at: string;
}): ProspectSummary {
  return {
    id: row.id,
    name: row.name,
    sector: row.sector as ProspectSector,
    siren: row.siren,
    websiteUrl: row.website_url,
    city: row.city,
    score: row.score,
    status: row.status as ProspectSummary["status"],
    statusReason: row.status_reason,
    discoveredAt: row.discovered_at,
    lastAction: row.last_action,
    lastActionAt: row.last_action_at,
  };
}

function mapRun(row: { id: string; job: string; status: string; started_at: string; finished_at: string | null; summary: unknown; error: string | null }): ProspectingJobRun {
  return {
    id: row.id,
    job: row.job,
    status: row.status as ProspectingJobRun["status"],
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    summary: (row.summary ?? {}) as Record<string, unknown>,
    error: row.error,
  };
}

function mapPrompt(row: { id: string; kind: string; version: number; content: string; is_active: boolean; created_at: string }): ProspectingPromptVersion {
  return { id: row.id, kind: row.kind as ProspectingPromptVersion["kind"], version: row.version, content: row.content, isActive: row.is_active, createdAt: row.created_at };
}

const count = async (query: PromiseLike<{ count: number | null; error: unknown }>) => {
  const { count: n, error } = await query;
  if (error) throw error;
  return n ?? 0;
};

// ---------------------------------------------------------------------------
// Funnel (attribution → trial → paid subscription)
// ---------------------------------------------------------------------------

type Funnel = { visits: number; signups: number; trials: number; subscriptions: number; mrrMinor: number };

async function funnel(campaignSlug?: string): Promise<{ total: Funnel; byKey: Map<string, Funnel> }> {
  let landing = db().from("prospecting_landing_stats").select("campaign_slug, variant, sector, human_visits");
  let attributions = db().from("prospecting_attributions").select("organization_id, campaign_slug, variant, sector, trial_started_at");
  if (campaignSlug) {
    landing = landing.eq("campaign_slug", campaignSlug);
    attributions = attributions.eq("campaign_slug", campaignSlug);
  }
  const [visits, attrs] = await Promise.all([landing, attributions]);
  const orgIds = (attrs.data ?? []).map((a) => a.organization_id);
  const subs = orgIds.length
    ? check(
        await db()
          .from("subscriptions")
          .select("organization_id, status, billing_interval, stripe_subscription_id, plans(monthly_price_minor, yearly_price_minor)")
          .in("organization_id", orgIds),
      )
    : [];
  const paid = new Map<string, number>();
  for (const s of subs) {
    if (!s.stripe_subscription_id || !["active", "past_due"].includes(s.status)) continue;
    const plan = s.plans as { monthly_price_minor: number; yearly_price_minor: number } | null;
    const mrr = s.billing_interval === "year" ? Math.round((plan?.yearly_price_minor ?? 0) / 12) : (plan?.monthly_price_minor ?? 0);
    paid.set(s.organization_id, mrr);
  }
  const empty = (): Funnel => ({ visits: 0, signups: 0, trials: 0, subscriptions: 0, mrrMinor: 0 });
  const total = empty();
  const byKey = new Map<string, Funnel>();
  const at = (variant: string | null, sector: string | null) => {
    const key = `${variant ?? "?"}:${sector ?? "?"}`;
    if (!byKey.has(key)) byKey.set(key, empty());
    return byKey.get(key)!;
  };
  for (const v of visits.data ?? []) {
    total.visits += v.human_visits;
    at(v.variant, v.sector).visits += v.human_visits;
  }
  for (const a of attrs.data ?? []) {
    const f = at(a.variant, a.sector);
    total.signups += 1;
    f.signups += 1;
    if (a.trial_started_at) {
      total.trials += 1;
      f.trials += 1;
    }
    const mrr = paid.get(a.organization_id);
    if (mrr !== undefined) {
      total.subscriptions += 1;
      total.mrrMinor += mrr;
      f.subscriptions += 1;
      f.mrrMinor += mrr;
    }
  }
  return { total, byKey };
}

async function funnelDetails(campaign: { id: string; slug: string } | null): Promise<ProspectingOverview["funnelDetails"]> {
  let visitors = db()
    .from("prospecting_emails")
    .select("id, company_id, variant, sector, visit_count, first_visit_at, last_visit_at, prospecting_companies(name)")
    .gt("visit_count", 0)
    .order("last_visit_at", { ascending: false })
    .limit(200);
  let signups = db()
    .from("prospecting_attributions")
    .select("organization_id, variant, sector, signed_up_at, trial_started_at, organizations(name)")
    .order("signed_up_at", { ascending: false })
    .limit(200);
  if (campaign) {
    visitors = visitors.eq("campaign_id", campaign.id);
    signups = signups.eq("campaign_slug", campaign.slug);
  }
  const [v, s] = await Promise.all([visitors, signups]);
  return {
    visitors: check(v).map((r) => ({
      emailId: r.id,
      companyId: r.company_id,
      companyName: r.prospecting_companies?.name ?? null,
      variant: r.variant as ProspectVariant,
      sector: r.sector as ProspectSector,
      visitCount: r.visit_count,
      firstVisitAt: r.first_visit_at,
      lastVisitAt: r.last_visit_at,
    })),
    signups: check(s).map((r) => ({
      organizationId: r.organization_id,
      organizationName: r.organizations?.name ?? null,
      variant: r.variant as ProspectVariant | null,
      sector: r.sector as ProspectSector | null,
      signedUpAt: r.signed_up_at,
      trialStartedAt: r.trial_started_at,
    })),
  };
}

// ---------------------------------------------------------------------------
// Service
// ---------------------------------------------------------------------------

async function usage(settings: ReturnType<typeof mapSettings>, campaignId: string | null): Promise<ProspectingApiUsage[]> {
  const day = new Date().toISOString().slice(0, 10);
  const month = day.slice(0, 7);
  const rows = check(await db().from("prospecting_api_usage").select("*"));
  const find = (provider: string, period: string, key: string | null) =>
    rows.find((r) => r.provider === provider && r.period === period && r.period_key === key);
  const blocked = (provider: string) => {
    const r = rows.filter((x) => x.provider === provider).sort((a, b) => (b.blocked_until ?? "").localeCompare(a.blocked_until ?? ""))[0];
    return {
      blockedUntil: r?.blocked_until && r.blocked_until > new Date().toISOString() ? r.blocked_until : null,
      lastError: r?.last_error ?? null,
    };
  };
  const e = env();
  const groq = [...new Set([settings.groqQualificationModel, settings.groqCopyModel])].map((model) => {
    const p = groqProvider(model);
    const today = find(p, "day", day);
    return {
      provider: p,
      today: { requests: today?.requests ?? 0, tokens: Number(today?.tokens ?? 0), limit: Math.min(settings.groqDailyRequestLimit, 100) },
      month: null,
      campaign: null,
      ...blocked(p),
    };
  });
  const brave = {
    provider: "brave",
    today: { requests: find("brave", "day", day)?.requests ?? 0, tokens: 0, limit: Math.min(settings.braveDailyLimit, e.BRAVE_DAILY_REQUEST_LIMIT) },
    month: { requests: find("brave", "month", month)?.requests ?? 0, limit: Math.min(settings.braveMonthlyLimit, e.BRAVE_MONTHLY_REQUEST_LIMIT) },
    campaign: campaignId
      ? { requests: find("brave", "campaign", campaignId)?.requests ?? 0, limit: Math.min(settings.braveCampaignLimit, e.BRAVE_CAMPAIGN_REQUEST_LIMIT) }
      : null,
    ...blocked("brave"),
  };
  return [...groq, brave];
}

export const prospectingService = {
  async overview(ctx: AuthedContext): Promise<ProspectingOverview> {
    await guard(ctx);
    const settings = await loadSettings();
    const campaign = await activeCampaign();
    const today = localTime(new Date(), settings.timezone).date;
    const emails = () => db().from("prospecting_emails").select("id", { count: "exact", head: true });
    const companies = () => db().from("prospecting_companies").select("id", { count: "exact", head: true });
    const [discovered, analyzed, qualified, manualReview, failed, replies, unsubscribes, toReview, todayRow, lastRun, f, u, details] = await Promise.all([
      count(companies()),
      count(companies().not("qualified_at", "is", null)),
      count(companies().in("status", ["qualified", "contacted"])),
      count(companies().eq("status", "manual_review")),
      count(campaign ? emails().eq("campaign_id", campaign.id).eq("status", "failed") : emails().eq("status", "failed")),
      count(emails().eq("status", "replied")),
      count(emails().eq("status", "unsubscribed")),
      count(emails().in("status", ["draft", "to_review"])),
      campaign
        ? db().from("prospecting_campaign_days").select("sent").eq("campaign_id", campaign.id).eq("day", today).maybeSingle()
        : Promise.resolve({ data: null }),
      db().from("prospecting_job_runs").select("*").order("started_at", { ascending: false }).limit(1).maybeSingle(),
      funnel(campaign?.slug),
      usage(settings, campaign?.id ?? null),
      funnelDetails(campaign),
    ]);

    const blockers = liveSendingBlockers(settings);
    let status: ProspectingOverview["status"];
    let statusReason: string | null = null;
    if (!settings.agentEnabled || !env().AGENT_ENABLED) {
      status = "disabled";
      statusReason = !env().AGENT_ENABLED ? "AGENT_ENABLED n'est pas à true sur le serveur." : "Agent désactivé dans la configuration.";
    } else if (settings.suspendedReason) {
      status = "suspended";
      statusReason = settings.suspendedReason;
    } else if (!campaign) {
      status = "idle";
      statusReason = "Aucune campagne active.";
    } else if (campaign.status === "paused") {
      status = "paused";
      statusReason = campaign.stop_reason;
    } else if (campaign.status === "simulation") {
      status = "simulation";
      statusReason = "Aucun e-mail n'est envoyé : les brouillons sont générés pour relecture.";
    } else if (!inSendWindow(new Date(), settings.timezone, settings.workingDays, settings.sendStartHour, settings.sendEndHour)) {
      status = "outside_hours";
      statusReason = `Envois du lundi au vendredi, de ${settings.sendStartHour} h à ${settings.sendEndHour} h (${settings.timezone}).`;
    } else {
      status = "running";
      statusReason = blockers.length ? `Envois bloqués : ${blockers.join(" ")}` : null;
    }

    return {
      status,
      statusReason,
      campaign: campaign ? mapCampaign(campaign) : null,
      companies: { discovered, analyzed, qualified, manualReview },
      emails: {
        sentToday: (todayRow.data as { sent: number } | null)?.sent ?? 0,
        sentCampaign: campaign?.sent_count ?? 0,
        failed,
        replies,
        unsubscribes,
        toReview,
      },
      funnel: f.total,
      funnelDetails: details,
      usage: u,
      nextRunAt: settings.agentEnabled ? nextTick(new Date()).toISOString() : null,
      lastRun: lastRun.data ? mapRun(lastRun.data) : null,
    };
  },

  async settings(ctx: AuthedContext): Promise<ProspectingSettingsView> {
    await guard(ctx);
    const settings = await loadSettings();
    const prompts = check(await db().from("prospecting_prompt_versions").select("*").eq("is_active", true));
    const active = (kind: "qualification" | "copywriting") => {
      const row = prompts.find((p) => p.kind === kind);
      return row ? mapPrompt(row) : null;
    };
    return {
      settings,
      environment: environmentView(settings),
      prompts: {
        qualification: { builtIn: BUILT_IN_PROMPTS.qualification, active: active("qualification") },
        copywriting: { builtIn: BUILT_IN_PROMPTS.copywriting, active: active("copywriting") },
      },
    };
  },

  async updateSettings(ctx: AuthedContext, input: ProspectingSettingsInput) {
    await guard(ctx, true);
    check(
      await db()
        .from("prospecting_settings")
        .update({
          agent_enabled: input.agentEnabled,
          dry_run: input.dryRun,
          sending_authorized: input.sendingAuthorized,
          min_score: input.minScore,
          daily_email_limit: input.dailyEmailLimit,
          campaign_email_limit: input.campaignEmailLimit,
          sector_split: input.sectorSplit,
          working_days: [...new Set(input.workingDays)].sort(),
          send_start_hour: input.sendStartHour,
          send_end_hour: input.sendEndHour,
          brave_daily_limit: input.braveDailyLimit,
          brave_monthly_limit: input.braveMonthlyLimit,
          brave_campaign_limit: input.braveCampaignLimit,
          groq_qualification_model: input.groqQualificationModel,
          groq_copy_model: input.groqCopyModel,
          groq_daily_request_limit: input.groqDailyRequestLimit,
          groq_daily_token_limit: input.groqDailyTokenLimit,
          trial_enabled: input.trialEnabled,
          trial_days: input.trialDays,
          pricing_in_email: input.pricingInEmail,
          providers: input.providers,
          updated_by: ctx.user.id,
          ...(input.clearSuspension ? { suspended_reason: null, suspended_at: null } : {}),
        })
        .eq("id", 1),
    );
    ctx.log.info("prospecting.settings_updated", { userId: ctx.user.id, agentEnabled: input.agentEnabled, dryRun: input.dryRun });
    return this.settings(ctx);
  },

  async savePrompt(ctx: AuthedContext, input: ProspectingPromptInput) {
    await guard(ctx, true);
    const { data: last } = await db()
      .from("prospecting_prompt_versions")
      .select("version")
      .eq("kind", input.kind)
      .order("version", { ascending: false })
      .limit(1)
      .maybeSingle();
    check(await db().from("prospecting_prompt_versions").update({ is_active: false }).eq("kind", input.kind).eq("is_active", true));
    const row = check(
      await db()
        .from("prospecting_prompt_versions")
        .insert({ kind: input.kind, version: (last?.version ?? 0) + 1, content: input.content, is_active: true, created_by: ctx.user.id })
        .select("*")
        .single(),
    );
    return mapPrompt(row);
  },

  async resetPrompt(ctx: AuthedContext, kind: "qualification" | "copywriting") {
    await guard(ctx, true);
    check(await db().from("prospecting_prompt_versions").update({ is_active: false }).eq("kind", kind).eq("is_active", true));
  },

  // ---- Prospects ----------------------------------------------------------

  async companies(
    ctx: AuthedContext,
    query: { page: number; pageSize: number; status?: string; sector?: string; search?: string; sort?: "score" | "status" },
  ): Promise<Page<ProspectSummary>> {
    await guard(ctx);
    const from = (query.page - 1) * query.pageSize;
    let q = db()
      .from("prospecting_companies")
      .select("id, name, sector, siren, website_url, city, score, status, status_reason, discovered_at, last_action, last_action_at", { count: "exact" });
    if (query.sort === "score") q = q.order("score", { ascending: false, nullsFirst: false });
    if (query.sort === "status") q = q.order("status_rank").order("score", { ascending: false, nullsFirst: false });
    q = q.order("last_action_at", { ascending: false }).order("id").range(from, from + query.pageSize - 1);
    if (query.status) q = q.eq("status", query.status);
    if (query.sector) q = q.eq("sector", query.sector);
    if (query.search) {
      const term = query.search.replace(/[%,()]/g, " ").trim();
      if (term) q = /^\d{9}$/.test(term) ? q.eq("siren", term) : q.or(`name.ilike.%${term}%,domain.ilike.%${term}%`);
    }
    const { data, count: total, error } = await q;
    if (error) throw error;
    return { items: (data ?? []).map(mapProspect), total: total ?? 0 };
  },

  async company(ctx: AuthedContext, rawId: string): Promise<ProspectDetail> {
    await guard(ctx);
    const companyId = id(rawId);
    const { data: row } = await db().from("prospecting_companies").select("*").eq("id", companyId).maybeSingle();
    if (!row) throw new AppError("NOT_FOUND");
    const [sources, contacts, qualifications, emails] = await Promise.all([
      db().from("prospecting_sources").select("*").eq("company_id", companyId).order("fetched_at"),
      db().from("prospecting_contacts").select("*").eq("company_id", companyId),
      db().from("prospecting_qualifications").select("id, model, score, decision, reasons, created_at").eq("company_id", companyId).order("created_at", { ascending: false }),
      db().from("prospecting_emails").select(EMAIL_SELECT).eq("company_id", companyId).order("created_at", { ascending: false }),
    ]);
    return {
      ...mapProspect(row),
      nafCode: row.naf_code,
      sizeBracket: row.size_bracket,
      establishments: row.establishments,
      address: row.address,
      postalCode: row.postal_code,
      scoreBreakdown: row.score_breakdown as Record<string, number> | null,
      scoreJustification: row.score_justification,
      signals: row.signals as Record<string, unknown> | null,
      personalization: row.personalization as ProspectDetail["personalization"],
      sources: (sources.data ?? []).map((s) => ({ id: s.id, kind: s.kind as "registry" | "website" | "search", provider: s.provider, url: s.url, signal: s.signal, excerpt: s.excerpt, fetchedAt: s.fetched_at })),
      contacts: (contacts.data ?? []).map((c) => ({ id: c.id, email: c.email, kind: c.kind as "role" | "named", sourceUrl: c.source_url, mxVerified: c.mx_verified, domainMatch: c.domain_match })),
      qualifications: (qualifications.data ?? []).map((q) => ({ id: q.id, model: q.model, score: q.score, decision: q.decision as "qualified" | "manual_review" | "rejected", reasons: q.reasons, createdAt: q.created_at })),
      emails: ((emails.data ?? []) as unknown as EmailWithJoins[]).map(mapEmail),
    };
  },

  /** Manual review: the admin takes the final decision on an uncertain prospect. */
  async reviewCompany(ctx: AuthedContext, rawId: string, input: { decision: "qualify" | "reject"; reason?: string }) {
    await guard(ctx, true);
    const companyId = id(rawId);
    const { data: row } = await db().from("prospecting_companies").select("status, personalization").eq("id", companyId).maybeSingle();
    if (!row) throw new AppError("NOT_FOUND");
    if (!["manual_review", "rejected", "qualified"].includes(row.status)) {
      throw new AppError("INVALID_STATE", "Seuls les prospects analysés peuvent être revus.");
    }
    check(
      await db()
        .from("prospecting_companies")
        .update({
          status: input.decision === "qualify" ? "qualified" : "rejected",
          status_reason: `Décision manuelle${input.reason ? ` : ${input.reason}` : ""}`.slice(0, 500),
          last_action: `manual_${input.decision}`,
          last_action_at: new Date().toISOString(),
          attempts: 0,
          locked_until: null,
        })
        .eq("id", companyId),
    );
  },

  /** GDPR erasure: deletes everything and keeps only hashes so the company is never contacted again. */
  async eraseCompany(ctx: AuthedContext, rawId: string) {
    await guard(ctx, true);
    const companyId = id(rawId);
    const { data: row } = await db().from("prospecting_companies").select("siren, domain").eq("id", companyId).maybeSingle();
    if (!row) throw new AppError("NOT_FOUND");
    const contacts = check(await db().from("prospecting_contacts").select("email").eq("company_id", companyId));
    await addSuppression("siren", row.siren, "erasure");
    if (row.domain) await addSuppression("domain", row.domain, "erasure");
    for (const c of contacts) await addSuppression("email", c.email, "erasure");
    const { data: sending } = await db().from("prospecting_emails").select("id").eq("company_id", companyId).eq("status", "sending").limit(1);
    if (sending?.length) throw new AppError("INVALID_STATE", "Un envoi est en cours pour ce prospect : réessayez dans quelques minutes.");
    check(await db().from("prospecting_companies").delete().eq("id", companyId));
    ctx.log.info("prospecting.company_erased", { userId: ctx.user.id });
  },

  async suppress(ctx: AuthedContext, input: { email?: string; domain?: string }) {
    await guard(ctx, true);
    if (input.email) await addSuppression("email", input.email, "manual");
    if (input.domain) await addSuppression("domain", input.domain, "manual");
  },

  // ---- E-mails ------------------------------------------------------------

  async emails(ctx: AuthedContext, query: { page: number; pageSize: number; status?: string; campaignId?: string }): Promise<Page<OutreachEmail>> {
    await guard(ctx);
    const from = (query.page - 1) * query.pageSize;
    let q = db().from("prospecting_emails").select(EMAIL_SELECT, { count: "exact" }).order("created_at", { ascending: false }).range(from, from + query.pageSize - 1);
    if (query.status) q = q.eq("status", query.status);
    if (query.campaignId) q = q.eq("campaign_id", query.campaignId);
    const { data, count: total, error } = await q;
    if (error) throw error;
    return { items: ((data ?? []) as unknown as EmailWithJoins[]).map(mapEmail), total: total ?? 0 };
  },

  async email(ctx: AuthedContext, rawId: string): Promise<OutreachEmail> {
    await guard(ctx);
    const { data } = await db().from("prospecting_emails").select(EMAIL_SELECT).eq("id", id(rawId)).maybeSingle();
    if (!data) throw new AppError("NOT_FOUND");
    const row = data as unknown as EmailWithJoins;
    return { ...mapEmail(row), previewHtml: previewHtml(row, new URL(ctx.request.url).origin) };
  },

  async updateEmail(ctx: AuthedContext, rawId: string, input: OutreachEmailUpdateInput) {
    await guard(ctx, true);
    const emailId = id(rawId);
    const { data: row } = await db().from("prospecting_emails").select("status, variant, campaign_id").eq("id", emailId).maybeSingle();
    if (!row) throw new AppError("NOT_FOUND");
    if (!["draft", "to_review", "approved"].includes(row.status)) {
      throw new AppError("INVALID_STATE", "Cet e-mail ne peut plus être modifié.");
    }
    const settings = await loadSettings();
    const errors = validateCopy(input, row.variant as ProspectVariant, {
      trialDays: settings.trialEnabled ? settings.trialDays : null,
      pricing: settings.pricingInEmail,
      requirePlaceholder: true,
    });
    check(
      await db()
        .from("prospecting_emails")
        .update({
          subject: input.subject,
          body: input.body,
          validation_errors: errors,
          // An edited e-mail goes back to review: approval always applies to the final text.
          status: row.status === "draft" ? "draft" : "to_review",
          approved_at: null,
          approved_by: null,
        })
        .eq("id", emailId)
        .in("status", ["draft", "to_review", "approved"]),
    );
    await logEvent("edited", emailId, row.campaign_id, { by: ctx.user.id, valid: errors.length === 0 });
    return this.email(ctx, emailId);
  },

  async decideEmail(ctx: AuthedContext, rawId: string, decision: "approve" | "reject" | "retry") {
    await guard(ctx, true);
    const emailId = id(rawId);
    const { data: row } = await db()
      .from("prospecting_emails")
      .select("status, validation_errors, failure_kind, campaign_id, error")
      .eq("id", emailId)
      .maybeSingle();
    if (!row) throw new AppError("NOT_FOUND");
    if (decision === "approve") {
      if (!["draft", "to_review"].includes(row.status)) throw new AppError("INVALID_STATE", "Cet e-mail n'est pas en attente de validation.");
      if (row.validation_errors.length) throw new AppError("INVALID_STATE", "Corrigez d'abord les erreurs de validation.");
      const { error } = await db()
        .from("prospecting_emails")
        .update({ status: "approved", approved_at: new Date().toISOString(), approved_by: ctx.user.id })
        .eq("id", emailId)
        .in("status", ["draft", "to_review"]);
      if ((error as { code?: string } | null)?.code === "23505") {
        throw new AppError("INVALID_STATE", "Cette entreprise a déjà un e-mail approuvé ou envoyé.");
      }
      if (error) throw error;
      await logEvent("approved", emailId, row.campaign_id, { by: ctx.user.id });
    } else if (decision === "reject") {
      if (!["draft", "to_review", "approved"].includes(row.status)) throw new AppError("INVALID_STATE", "Cet e-mail ne peut plus être rejeté.");
      check(await db().from("prospecting_emails").update({ status: "rejected" }).eq("id", emailId).in("status", ["draft", "to_review", "approved"]));
      await logEvent("rejected", emailId, row.campaign_id, { by: ctx.user.id });
    } else {
      // Only a definite failure (never accepted by the server) can be retried, and only by hand.
      if (row.status !== "failed" || row.failure_kind !== "definite" || /rebond/.test(row.error ?? "")) {
        throw new AppError("INVALID_STATE", "Seul un échec certain (message jamais accepté) peut être relancé.");
      }
      check(
        await db()
          .from("prospecting_emails")
          .update({ status: "approved", failure_kind: null, error: null, approved_at: new Date().toISOString(), approved_by: ctx.user.id })
          .eq("id", emailId)
          .eq("status", "failed"),
      );
      await logEvent("approved", emailId, row.campaign_id, { by: ctx.user.id, retry: true });
    }
  },

  // ---- Campaigns ----------------------------------------------------------

  async campaigns(ctx: AuthedContext): Promise<ProspectingCampaign[]> {
    await guard(ctx);
    return check(await db().from("prospecting_campaigns").select("*").order("created_at", { ascending: false })).map(mapCampaign);
  },

  async campaign(ctx: AuthedContext, rawId: string): Promise<ProspectingCampaignDetail> {
    await guard(ctx);
    const { data: row } = await db().from("prospecting_campaigns").select("*").eq("id", id(rawId)).maybeSingle();
    if (!row) throw new AppError("NOT_FOUND");
    const emails = check(await db().from("prospecting_emails").select("status, variant, sector, sent_at").eq("campaign_id", row.id));
    const counts = Object.fromEntries(EMAIL_STATUSES.map((s) => [s, 0])) as Record<OutreachEmailStatus, number>;
    const { byKey } = await funnel(row.slug);
    const results = new Map<string, VariantResult>();
    const shown = [...new Set([...(row.variants as ProspectVariant[]), ...emails.map((e) => e.variant as ProspectVariant)])].sort();
    for (const variant of shown) {
      for (const sector of ["insurance", "credit"] as ProspectSector[]) {
        const f = byKey.get(`${variant}:${sector}`);
        results.set(`${variant}:${sector}`, {
          variant, sector, sent: 0, replies: 0, unsubscribes: 0,
          visits: f?.visits ?? 0, signups: f?.signups ?? 0, trials: f?.trials ?? 0, subscriptions: f?.subscriptions ?? 0,
        });
      }
    }
    for (const e of emails) {
      counts[e.status as OutreachEmailStatus] += 1;
      const r = results.get(`${e.variant}:${e.sector}`);
      if (!r) continue;
      if (e.sent_at) r.sent += 1;
      if (e.status === "replied") r.replies += 1;
      if (e.status === "unsubscribed") r.unsubscribes += 1;
    }
    const list = [...results.values()];
    const perVariant = new Map<string, number>();
    for (const r of list) perVariant.set(r.variant, (perVariant.get(r.variant) ?? 0) + r.sent);
    return {
      ...mapCampaign(row),
      counts,
      results: list,
      sampleTooSmall: [...perVariant.values()].some((n) => n < 100),
    };
  },

  async createCampaign(ctx: AuthedContext, input: ProspectingCampaignInput) {
    await guard(ctx, true);
    const settings = await loadSettings();
    const row = check(
      await db()
        .from("prospecting_campaigns")
        .insert({
          slug: input.slug,
          name: input.name,
          starts_on: input.startsOn,
          working_days_count: input.workingDaysCount,
          ends_on: campaignEndDate(input.startsOn, input.workingDaysCount, settings.workingDays),
          daily_limit: input.dailyLimit,
          total_limit: input.totalLimit,
          sector_quotas: input.sectorQuotas,
          ramp_up: input.rampUp,
          variants: [...new Set(input.variants)],
          auto_approve: input.autoApprove,
          created_by: ctx.user.id,
        })
        .select("*")
        .single(),
    );
    return mapCampaign(row);
  },

  async updateCampaign(ctx: AuthedContext, rawId: string, input: ProspectingCampaignUpdateInput) {
    await guard(ctx, true);
    const campaignId = id(rawId);
    const { data: row } = await db().from("prospecting_campaigns").select("status, sent_count").eq("id", campaignId).maybeSingle();
    if (!row) throw new AppError("NOT_FOUND");
    if (!["draft", "simulation", "paused"].includes(row.status)) {
      throw new AppError("INVALID_STATE", "Mettez la campagne en pause avant de la modifier.");
    }
    if (input.totalLimit < row.sent_count) throw new AppError("INVALID_STATE", "Le plafond ne peut pas être inférieur aux e-mails déjà envoyés.");
    const settings = await loadSettings();
    const updated = check(
      await db()
        .from("prospecting_campaigns")
        .update({
          name: input.name,
          starts_on: input.startsOn,
          working_days_count: input.workingDaysCount,
          ends_on: campaignEndDate(input.startsOn, input.workingDaysCount, settings.workingDays),
          daily_limit: input.dailyLimit,
          total_limit: input.totalLimit,
          sector_quotas: input.sectorQuotas,
          ramp_up: input.rampUp,
          variants: [...new Set(input.variants)],
          auto_approve: input.autoApprove,
        })
        .eq("id", campaignId)
        .select("*")
        .single(),
    );
    return mapCampaign(updated);
  },

  async transition(ctx: AuthedContext, rawId: string, input: ProspectingCampaignTransitionInput) {
    await guard(ctx, true);
    const campaignId = id(rawId);
    const { data: row } = await db().from("prospecting_campaigns").select("*").eq("id", campaignId).maybeSingle();
    if (!row) throw new AppError("NOT_FOUND");
    const settings = await loadSettings();
    const today = localTime(new Date(), settings.timezone).date;
    const set = async (from: CampaignStatus[], values: Partial<CampaignRow>) => {
      const { data, error } = await db().from("prospecting_campaigns").update(values).eq("id", campaignId).in("status", from).select("*");
      if ((error as { code?: string } | null)?.code === "23505") throw new AppError("INVALID_STATE", "Une autre campagne est déjà active.");
      if (error) throw error;
      if (!data?.length) throw new AppError("INVALID_STATE", "Cette action n'est pas possible dans l'état actuel de la campagne.");
      return mapCampaign(data[0]!);
    };
    const goLive = async (from: CampaignStatus[]) => {
      const blockers = liveSendingBlockers(settings);
      if (blockers.length) throw new AppError("INVALID_STATE", `Envoi réel impossible : ${blockers.join(" ")}`);
      if (!input.confirm) throw new AppError("INVALID_STATE", "Confirmez explicitement l'activation des envois réels.");
      if (row.ends_on < today) throw new AppError("INVALID_STATE", "Les dates de la campagne sont passées : modifiez-les d'abord.");
      return set(from, {
        status: "running",
        total_limit: Math.max(row.sent_count, effectiveTotalLimit(row.total_limit, settings)),
        activated_at: row.activated_at ?? new Date().toISOString(),
        activated_by: row.activated_by ?? ctx.user.id,
        stop_reason: null,
      });
    };
    let result: ProspectingCampaign;
    switch (input.action) {
      case "simulate":
        result = await set(["draft"], { status: "simulation" });
        break;
      case "activate":
        result = await goLive(["draft", "simulation"]);
        break;
      case "pause":
        result = await set(["running", "simulation"], { status: "paused", stop_reason: input.reason ?? "Pause manuelle" });
        break;
      case "resume":
        // A campaign never restarts by itself: resuming is always an explicit admin action.
        result = row.activated_at ? await goLive(["paused"]) : await set(["paused"], { status: "simulation", stop_reason: null });
        break;
      case "stop":
        result = await set(ACTIVE, { status: "stopped", completed_at: new Date().toISOString(), stop_reason: input.reason ?? "Arrêt manuel" });
        check(
          await db()
            .from("prospecting_emails")
            .update({ status: "blocked", error: "campagne arrêtée" })
            .eq("campaign_id", campaignId)
            .in("status", ["draft", "to_review", "approved", "scheduled"]),
        );
        break;
    }
    ctx.log.info("prospecting.campaign_transition", { userId: ctx.user.id, campaignId, action: input.action });
    return result;
  },

  // ---- Runs & tools -------------------------------------------------------

  async runs(ctx: AuthedContext, query: { page: number; pageSize: number }): Promise<Page<ProspectingJobRun>> {
    await guard(ctx);
    const from = (query.page - 1) * query.pageSize;
    const { data, count: total, error } = await db()
      .from("prospecting_job_runs")
      .select("*", { count: "exact" })
      .order("started_at", { ascending: false })
      .range(from, from + query.pageSize - 1);
    if (error) throw error;
    return { items: (data ?? []).map(mapRun), total: total ?? 0 };
  },

  /** Runs one tick now (same locks and guards as the scheduled job). */
  async runNow(ctx: AuthedContext) {
    await guard(ctx, true);
    return runTick(ctx.log, { apiOrigin: new URL(ctx.request.url).origin, manual: true });
  },

  /**
   * Checks the SMTP connection; with `send`, sends one test message to the admin's own
   * address only (never to a prospect).
   */
  async smtpTest(ctx: AuthedContext, send: boolean) {
    await guard(ctx, true);
    const result = await verifySmtp();
    if (!result.ok || !send) return { ...result, sent: false };
    const to = ctx.user.email;
    if (!to) throw new AppError("INVALID_STATE", "Votre compte n'a pas d'adresse e-mail.");
    const fakeId = crypto.randomUUID();
    const sample: ComposeOptions = {
      body: SAMPLE_BODY,
      ctaUrl: trackedUrl(env().REFFO_URL, "test-smtp", "B", "insurance"),
      unsubscribeUrl: unsubscribeUrl(new URL(ctx.request.url).origin, unsubscribeToken(fakeId)),
      privacyUrl: new URL(LEGAL_PATHS.privacy, env().REFFO_URL).toString(),
      sector: "insurance",
      website: "exemple.fr",
    };
    const sent = await sendOutreach({
      emailId: fakeId,
      to,
      subject: "[Test] Votre réseau d'apporteurs",
      text: composeMessage(sample),
      html: composeHtml(sample, env().REFFO_URL),
      unsubscribeUrl: sample.unsubscribeUrl,
    });
    return { ok: sent.outcome === "sent", sent: sent.outcome === "sent", error: sent.outcome === "sent" ? undefined : sent.error };
  },
};
