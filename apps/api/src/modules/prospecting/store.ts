import "server-only";
import { createServiceClient, type DbClient, type Tables } from "@reffo/database";
import type { ProspectingSettings, ProviderKey } from "@reffo/types";
import { databaseConfig } from "@/config/env";

/**
 * Privileged access to the prospecting tables (RLS without policies: service role only).
 * Admin endpoints call `prospecting_assert_admin` with the admin's JWT first.
 */
let client: DbClient | undefined;
export const db = () => (client ??= createServiceClient(databaseConfig()));

export type CompanyRow = Tables<"prospecting_companies">;
export type CampaignRow = Tables<"prospecting_campaigns">;
export type EmailRow = Tables<"prospecting_emails">;
export type SettingsRow = Tables<"prospecting_settings">;

/** Throws the Supabase error; `data` is only null for empty single-row reads. */
export function check<R extends { data: unknown; error: unknown }>(result: R): NonNullable<R["data"]> {
  if (result.error) throw result.error;
  return result.data as NonNullable<R["data"]>;
}

/** The type generator declares `setof <table>` RPCs as `string[]`; they return full rows. */
export function rowsOf<T>(result: { data: unknown; error: unknown }): T[] {
  if (result.error) throw result.error;
  return (result.data as T[] | null) ?? [];
}

export function mapSettings(row: SettingsRow): ProspectingSettings {
  return {
    agentEnabled: row.agent_enabled,
    dryRun: row.dry_run,
    sendingAuthorized: row.sending_authorized,
    minScore: row.min_score,
    dailyEmailLimit: row.daily_email_limit,
    campaignEmailLimit: row.campaign_email_limit,
    sectorSplit: row.sector_split as ProspectingSettings["sectorSplit"],
    timezone: row.timezone,
    workingDays: row.working_days,
    sendStartHour: row.send_start_hour,
    sendEndHour: row.send_end_hour,
    braveDailyLimit: row.brave_daily_limit,
    braveMonthlyLimit: row.brave_monthly_limit,
    braveCampaignLimit: row.brave_campaign_limit,
    groqQualificationModel: row.groq_qualification_model,
    groqCopyModel: row.groq_copy_model,
    groqDailyRequestLimit: row.groq_daily_request_limit,
    groqDailyTokenLimit: row.groq_daily_token_limit,
    trialEnabled: row.trial_enabled,
    trialDays: row.trial_days,
    pricingInEmail: row.pricing_in_email,
    providers: row.providers as Record<ProviderKey, { enabled: boolean; authorized: boolean }>,
    suspendedReason: row.suspended_reason,
    suspendedAt: row.suspended_at,
    updatedAt: row.updated_at,
  };
}

export async function loadSettingsRow() {
  return check(await db().from("prospecting_settings").select("*").eq("id", 1).single());
}

export async function loadSettings() {
  return mapSettings(await loadSettingsRow());
}

/** The agent stops itself and shows the reason in the back-office. */
export async function suspendAgent(reason: string) {
  check(
    await db()
      .from("prospecting_settings")
      .update({ suspended_reason: reason.slice(0, 500), suspended_at: new Date().toISOString() })
      .eq("id", 1)
      .is("suspended_reason", null),
  );
}

export async function activeCampaign(): Promise<CampaignRow | null> {
  const { data, error } = await db()
    .from("prospecting_campaigns")
    .select("*")
    .in("status", ["simulation", "running", "paused"])
    .maybeSingle();
  if (error) throw error;
  return data;
}

export type BudgetResult = "ok" | "blocked" | `limit:${string}`;

/** Reserves one request of an external API against all its limits (atomic, persistent). */
export async function consumeApi(
  provider: string,
  limits: { day?: number; month?: number; campaign?: number },
  campaignId: string | null,
): Promise<BudgetResult> {
  const clean = Object.fromEntries(Object.entries(limits).filter(([, v]) => v !== undefined));
  const { data, error } = await db().rpc("prospecting_consume_api", {
    p_provider: provider,
    p_limits: clean,
    p_campaign: campaignId as string,
  });
  if (error) throw error;
  return data as BudgetResult;
}

export async function recordTokens(provider: string, tokens: number) {
  check(await db().rpc("prospecting_record_tokens", { p_provider: provider, p_tokens: Math.round(tokens) }));
}

export async function blockApi(provider: string, until: Date, error: string) {
  check(
    await db().rpc("prospecting_block_api", {
      p_provider: provider,
      p_until: until.toISOString(),
      p_error: error,
    }),
  );
}

export async function usageToday(provider: string) {
  const day = new Date().toISOString().slice(0, 10);
  const { data } = await db()
    .from("prospecting_api_usage")
    .select("requests, tokens")
    .eq("provider", provider)
    .eq("period", "day")
    .eq("period_key", day)
    .maybeSingle();
  return { requests: data?.requests ?? 0, tokens: Number(data?.tokens ?? 0) };
}

export async function logEvent(
  type: Tables<"prospecting_email_events">["type"],
  emailId: string | null,
  campaignId: string | null,
  detail: Record<string, unknown> = {},
) {
  await db()
    .from("prospecting_email_events")
    .insert({ type, email_id: emailId, campaign_id: campaignId, detail: detail as never });
}
