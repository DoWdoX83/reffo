import "server-only";
import { outreachAttributionSchema, type OutreachAttribution } from "@reffo/validation";
import { capture } from "@/lib/analytics";
import type { Logger } from "@/lib/logger";
import { TRIAL_VARIANTS } from "./config";
import { check, db, loadSettings } from "./store";

type Pending = { attribution: OutreachAttribution; campaignId: string; trialGranted: boolean } | null;

/**
 * Before the first organization of a person who signed up from an outreach e-mail: grants
 * the campaign's free trial (consumed by create_organization). Never blocks the creation.
 */
export async function prepareOutreachSignup(userId: string, log: Logger): Promise<Pending> {
  try {
    const { data } = await db().auth.admin.getUserById(userId);
    const parsed = outreachAttributionSchema.safeParse(data.user?.user_metadata?.outreach);
    if (!parsed.success) return null;
    const { data: campaign } = await db().from("prospecting_campaigns").select("id").eq("slug", parsed.data.campaign).maybeSingle();
    if (!campaign) return null;
    const { count } = await db().from("organization_members").select("organization_id", { count: "exact", head: true }).eq("user_id", userId);
    if ((count ?? 0) > 0) return null;

    const settings = await loadSettings();
    let trialGranted = false;
    // Only the variants that promise the trial grant it.
    if (settings.trialEnabled && parsed.data.variant && TRIAL_VARIANTS.includes(parsed.data.variant)) {
      const { error } = await db().from("free_tier_grants").insert({ user_id: userId, days: settings.trialDays });
      trialGranted = !error;
      if (error && error.code !== "23505") throw error;
    }
    return { attribution: parsed.data, campaignId: campaign.id, trialGranted };
  } catch (error) {
    log.warn("prospecting.attribution_failed", { cause: String((error as Error)?.message ?? error) });
    return null;
  }
}

export async function recordOutreachSignup(pending: Pending, organizationId: string, log: Logger) {
  if (!pending) return;
  try {
    const { data: grant } = await db()
      .from("free_tier_grants")
      .select("consumed_at")
      .eq("organization_id", organizationId)
      .not("consumed_at", "is", null)
      .maybeSingle();
    const now = new Date().toISOString();
    check(
      await db().from("prospecting_attributions").upsert(
        {
          organization_id: organizationId,
          campaign_id: pending.campaignId,
          campaign_slug: pending.attribution.campaign,
          variant: pending.attribution.variant ?? null,
          sector: pending.attribution.sector ?? null,
          signed_up_at: now,
          trial_started_at: grant?.consumed_at ?? null,
        },
        { onConflict: "organization_id", ignoreDuplicates: true },
      ),
    );
    const props = {
      campaign: pending.attribution.campaign,
      variant: pending.attribution.variant ?? null,
      sector: pending.attribution.sector ?? null,
    };
    const distinct = `org:${organizationId}`;
    void capture("outreach_signup_completed", distinct, props, log);
    if (grant?.consumed_at) void capture("outreach_trial_started", distinct, props, log);
  } catch (error) {
    log.warn("prospecting.attribution_failed", { cause: String((error as Error)?.message ?? error) });
  }
}

/** Marks attributed organizations that started a paid subscription (KPI), once. */
export async function syncOutreachSubscriptions(log: Logger) {
  const pending = check(
    await db().from("prospecting_attributions").select("organization_id, campaign_slug, variant, sector").is("subscribed_at", null).limit(200),
  );
  if (!pending.length) return 0;
  const subs = check(
    await db()
      .from("subscriptions")
      .select("organization_id, status, stripe_subscription_id")
      .in("organization_id", pending.map((p) => p.organization_id)),
  );
  let marked = 0;
  for (const s of subs) {
    if (!s.stripe_subscription_id || !["active", "past_due"].includes(s.status)) continue;
    const a = pending.find((p) => p.organization_id === s.organization_id)!;
    const { data } = await db()
      .from("prospecting_attributions")
      .update({ subscribed_at: new Date().toISOString() })
      .eq("organization_id", s.organization_id)
      .is("subscribed_at", null)
      .select("organization_id");
    if (!data?.length) continue;
    marked += 1;
    void capture("outreach_subscription_started", `org:${s.organization_id}`, { campaign: a.campaign_slug, variant: a.variant, sector: a.sector }, log);
  }
  return marked;
}
