import "server-only";
import type Stripe from "stripe";
import { createServiceClient, type DbClient } from "@reffo/database";
import type { Tables } from "@reffo/database/types";
import type { PayoutAccount, PayoutRedirect } from "@reffo/types";
import { databaseConfig, env } from "@/config/env";
import { AppError } from "@/errors/app-error";
import { isStripeError, stripe } from "@/integrations/stripe";
import type { AuthedContext } from "@/lib/http/route";

type Row = Tables<"payout_accounts">;

/** Stripe state is refreshed on read when older than this, until the account is active. */
const STALE_MS = 60_000;

let client: DbClient | undefined;
const service = () => (client ??= createServiceClient(databaseConfig()));

function paymentsPage(query: string) {
  return `${env().NEXT_PUBLIC_PARTNER_APP_URL}/payments?${query}`;
}

/** Back to the deal form of `partnerId` (a validated uuid) once Stripe is done. */
function newDealPage(partnerId: string, query: string) {
  return `${env().NEXT_PUBLIC_PARTNER_APP_URL}/deals/new?company=${partnerId}&${query}`;
}

async function callStripe<T>(ctx: AuthedContext, operation: string, run: () => Promise<T>) {
  try {
    return await run();
  } catch (error) {
    if (!isStripeError(error)) throw error;
    ctx.log.error("stripe.failed", { operation, type: error.type, code: error.code });
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "Le service de paiement est momentanément indisponible.",
    );
  }
}

function toPayoutAccount(row: Row | null): PayoutAccount {
  if (!row) {
    return {
      status: "not_started",
      country: null,
      bankName: null,
      bankLast4: null,
      currency: null,
      requirementsDue: 0,
      syncedAt: null,
    };
  }
  const status =
    row.payouts_enabled && row.transfers_active
      ? "active"
      : !row.details_submitted || row.requirements_due.length > 0
        ? "incomplete"
        : "pending_verification";
  return {
    status,
    country: row.country,
    bankName: row.bank_name,
    bankLast4: row.bank_last4,
    currency: row.default_currency?.toUpperCase() ?? null,
    requirementsDue: row.requirements_due.length,
    syncedAt: row.synced_at,
  };
}

function toColumns(account: Stripe.Account) {
  const bank = account.external_accounts?.data.find(
    (a): a is Stripe.BankAccount => a.object === "bank_account",
  );
  return {
    country: account.country ?? "FR",
    details_submitted: account.details_submitted ?? false,
    payouts_enabled: account.payouts_enabled ?? false,
    transfers_active: account.capabilities?.transfers === "active",
    requirements_due: account.requirements?.currently_due ?? [],
    disabled_reason: account.requirements?.disabled_reason ?? null,
    bank_name: bank?.bank_name ?? null,
    bank_last4: bank?.last4 ?? null,
    default_currency: account.default_currency ?? null,
    synced_at: new Date().toISOString(),
  };
}

async function loadRow(userId: string) {
  const { data, error } = await service()
    .from("payout_accounts")
    .select("*")
    .eq("user_id", userId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function sync(ctx: AuthedContext, row: Row): Promise<Row> {
  const account = await callStripe(ctx, "accounts.retrieve", () =>
    stripe().accounts.retrieve(row.stripe_account_id),
  );
  const { data, error } = await service()
    .from("payout_accounts")
    .update(toColumns(account))
    .eq("user_id", row.user_id)
    .select("*")
    .single();
  if (error) throw error;
  return data;
}

/** Only users attached to at least one company can set up payouts. */
async function requirePartnerUser(ctx: AuthedContext) {
  const { data, error } = await ctx.db.rpc("my_partner_relationships");
  if (error) throw error;
  if (!data?.length) throw new AppError("FORBIDDEN");
}

export const payoutsService = {
  /** Webhook (Connect): keeps a partner's payout account in sync with Stripe. */
  async applyAccountEvent(account: Stripe.Account) {
    const { data, error } = await service()
      .from("payout_accounts")
      .update(toColumns(account))
      .eq("stripe_account_id", account.id)
      .select("user_id");
    if (error) throw error;
    return data?.length ? ("processed" as const) : ("ignored" as const);
  },

  async get(ctx: AuthedContext): Promise<PayoutAccount> {
    let row = await loadRow(ctx.user.id);
    const fresh = row?.synced_at && Date.now() - new Date(row.synced_at).getTime() < STALE_MS;
    if (row && !fresh && !(row.payouts_enabled && row.transfers_active)) {
      row = await sync(ctx, row);
    }
    return toPayoutAccount(row);
  },

  async sync(ctx: AuthedContext): Promise<PayoutAccount> {
    const row = await loadRow(ctx.user.id);
    return toPayoutAccount(row ? await sync(ctx, row) : null);
  },

  /**
   * Creates the Express account on first use, then returns a Stripe onboarding link.
   * With `returnToPartnerId`, Stripe sends the partner back to that company's deal form.
   */
  async onboarding(ctx: AuthedContext, returnToPartnerId?: string): Promise<PayoutRedirect> {
    await requirePartnerUser(ctx);
    let row = await loadRow(ctx.user.id);

    if (!row) {
      // New Connect platforms can only create accounts through Accounts v2; the v1 API
      // still reads them and creates their onboarding links.
      const created = await callStripe(ctx, "v2.core.accounts.create", () =>
        stripe().v2.core.accounts.create(
          {
            contact_email: ctx.user.email ?? undefined,
            identity: { country: "FR" },
            dashboard: "express",
            defaults: {
              currency: "eur",
              responsibilities: { fees_collector: "application", losses_collector: "application" },
            },
            configuration: {
              recipient: {
                capabilities: { stripe_balance: { stripe_transfers: { requested: true } } },
              },
            },
            metadata: { user_id: ctx.user.id },
          },
          { idempotencyKey: `payout-account-v2:${ctx.user.id}` },
        ),
      );
      const account = await callStripe(ctx, "accounts.retrieve", () =>
        stripe().accounts.retrieve(created.id),
      );
      const inserted = await service()
        .from("payout_accounts")
        .upsert(
          { user_id: ctx.user.id, stripe_account_id: account.id, ...toColumns(account) },
          { onConflict: "user_id", ignoreDuplicates: true },
        )
        .select("*")
        .maybeSingle();
      if (inserted.error) throw inserted.error;
      row = inserted.data ?? (await loadRow(ctx.user.id));
      if (!row) throw new Error("payout account not stored");
      ctx.log.info("payouts.account_created");
    }

    const stripeAccountId = row.stripe_account_id;
    const link = await callStripe(ctx, "accountLinks.create", () =>
      stripe().accountLinks.create({
        account: stripeAccountId,
        type: "account_onboarding",
        refresh_url: returnToPartnerId
          ? newDealPage(returnToPartnerId, "onboarding=refresh")
          : paymentsPage("onboarding=refresh"),
        return_url: returnToPartnerId
          ? newDealPage(returnToPartnerId, "onboarding=return")
          : paymentsPage("onboarding=return"),
      }),
    );
    return { url: link.url };
  },

  /** Stripe Express dashboard (payouts, bank details, tax documents). */
  async dashboard(ctx: AuthedContext): Promise<PayoutRedirect> {
    const row = await loadRow(ctx.user.id);
    if (!row?.details_submitted) {
      throw new AppError("INVALID_STATE", "Terminez d'abord la configuration de vos paiements.");
    }
    const link = await callStripe(ctx, "accounts.createLoginLink", () =>
      stripe().accounts.createLoginLink(row.stripe_account_id),
    );
    return { url: link.url };
  },
};
