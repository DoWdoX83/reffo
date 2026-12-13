import "server-only";
import type Stripe from "stripe";
import { createServiceClient, type DbClient } from "@reffo/database";
import type {
  CommissionCollection,
  CommissionMandate,
  CurrencyCode,
  PayoutRedirect,
} from "@reffo/types";
import { databaseConfig, env } from "@/config/env";
import { AppError } from "@/errors/app-error";
import { isStripeError, stripe } from "@/integrations/stripe";
import type { AuthedContext } from "@/lib/http/route";
import type { Logger } from "@/lib/logger";
import { requirePermission, requireWrite } from "@/modules/organizations/organizations.policy";

/**
 * Commissions paid via reffo: the company signs a SEPA mandate, is debited once a month
 * (commissions + payment fees), then each partner receives a Stripe transfer and an
 * acquitted statement. Rows are written with the service role only.
 */

const MANDATE_KIND = "commission_mandate";
const COLLECTION_KIND = "commission_collection";

let client: DbClient | undefined;
const service = () => (client ??= createServiceClient(databaseConfig()));

function commissionsPage(organizationId: string) {
  return `${env().NEXT_PUBLIC_COMPANY_APP_URL}/o/${organizationId}/commissions`;
}

const stripeMessage = (error: unknown) =>
  isStripeError(error)
    ? `${error.code ?? error.type}: ${error.message}`.slice(0, 500)
    : String((error as Error)?.message ?? error).slice(0, 500);

async function callStripe<T>(log: Logger, operation: string, run: () => Promise<T>): Promise<T> {
  try {
    return await run();
  } catch (error) {
    if (!isStripeError(error)) throw error;
    log.error("stripe.failed", { operation, type: error.type, code: error.code });
    throw new AppError(
      "SERVICE_UNAVAILABLE",
      "Le service de paiement est momentanément indisponible.",
    );
  }
}

async function stripeCustomer(organizationId: string) {
  const { data, error } = await service()
    .from("subscriptions")
    .select("stripe_customer_id")
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (error) throw error;
  return data?.stripe_customer_id ?? null;
}

async function loadMandate(organizationId: string) {
  const { data, error } = await service()
    .from("commission_debit_mandates")
    .select("*")
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Stores the mandate of a completed setup Checkout session (idempotent). */
async function storeMandate(session: Stripe.Checkout.Session, log: Logger) {
  const organizationId = session.metadata?.organization_id;
  if (session.metadata?.kind !== MANDATE_KIND || !organizationId) return "ignored" as const;
  if (session.mode !== "setup" || session.status !== "complete") return "ignored" as const;

  const full =
    typeof session.setup_intent === "string" || !session.setup_intent
      ? await stripe().checkout.sessions.retrieve(session.id, {
          expand: ["setup_intent.payment_method"],
        })
      : session;
  const intent = full.setup_intent as Stripe.SetupIntent | null;
  const method = intent?.payment_method as Stripe.PaymentMethod | null;
  if (!intent || intent.status !== "succeeded" || !method || method.type !== "sepa_debit") {
    log.warn("commission_mandate.incomplete", { organizationId });
    return "ignored" as const;
  }

  const customer = typeof full.customer === "string" ? full.customer : full.customer?.id;
  if (!customer || customer !== (await stripeCustomer(organizationId))) {
    log.error("commission_mandate.customer_mismatch", { organizationId });
    return "ignored" as const;
  }

  const { error } = await service()
    .from("commission_debit_mandates")
    .upsert(
      {
        organization_id: organizationId,
        stripe_payment_method_id: method.id,
        stripe_mandate_id: typeof intent.mandate === "string" ? intent.mandate : intent.mandate?.id,
        bank_name: method.sepa_debit?.bank_code ?? null,
        bank_last4: method.sepa_debit?.last4 ?? null,
      },
      { onConflict: "organization_id" },
    );
  if (error) throw error;
  log.info("commission_mandate.stored", { organizationId });
  return "processed" as const;
}

type CollectionRow = {
  id: string;
  organization_id: string;
  period_month: string;
  currency: string;
  total_minor: number;
  status: string;
  stripe_payment_intent_id: string | null;
};

async function loadCollection(id: string): Promise<CollectionRow | null> {
  const { data, error } = await service()
    .from("commission_collections")
    .select(
      "id, organization_id, period_month, currency, commissions_minor, fee_minor, total_minor, status, stripe_payment_intent_id",
    )
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  if (!data) return null;
  const { commissions_minor, fee_minor, ...row } = data;
  return { ...row, total_minor: row.total_minor ?? commissions_minor + fee_minor };
}

async function failCollection(id: string, reason: string, log: Logger) {
  const { error } = await service().rpc("fail_commission_collection", {
    p_collection_id: id,
    p_reason: reason,
  });
  if (error) throw error;
  log.warn("commission_collection.failed", { collectionId: id, reason });
}

/** Debits one collection on the company's mandate. */
async function charge(collection: CollectionRow, log: Logger) {
  const [mandate, customer] = await Promise.all([
    loadMandate(collection.organization_id),
    stripeCustomer(collection.organization_id),
  ]);
  if (!mandate || !customer) {
    await failCollection(collection.id, "Aucun mandat de prélèvement actif.", log);
    return;
  }
  if (collection.currency !== "EUR") {
    await failCollection(collection.id, "Le prélèvement SEPA n'accepte que l'euro.", log);
    return;
  }

  let intent: Stripe.PaymentIntent;
  try {
    intent = await stripe().paymentIntents.create(
      {
        amount: collection.total_minor,
        currency: "eur",
        customer,
        payment_method: mandate.stripe_payment_method_id,
        allowed_payment_method_types: ["sepa_debit"],
        ...(mandate.stripe_mandate_id ? { mandate: mandate.stripe_mandate_id } : {}),
        confirm: true,
        off_session: true,
        description: `Commissions apporteurs — ${collection.period_month.slice(0, 7)}`,
        metadata: {
          kind: COLLECTION_KIND,
          collection_id: collection.id,
          organization_id: collection.organization_id,
        },
      },
      { idempotencyKey: `commission-collection:${collection.id}` },
    );
  } catch (error) {
    await failCollection(collection.id, stripeMessage(error), log);
    return;
  }

  const { error } = await service()
    .from("commission_collections")
    .update({ stripe_payment_intent_id: intent.id })
    .eq("id", collection.id);
  if (error) throw error;

  if (intent.status === "succeeded") {
    await succeedAndTransfer(collection.id, intent, log);
  } else if (intent.status === "requires_payment_method" || intent.status === "canceled") {
    await failCollection(
      collection.id,
      intent.last_payment_error?.message ?? "Prélèvement refusé.",
      log,
    );
  }
  log.info("commission_collection.charged", { collectionId: collection.id, status: intent.status });
}

/** Marks the debit succeeded, then transfers each partner's share (idempotent). */
async function succeedAndTransfer(collectionId: string, intent: Stripe.PaymentIntent, log: Logger) {
  const done = await service().rpc("succeed_commission_collection", {
    p_collection_id: collectionId,
  });
  if (done.error) throw done.error;

  const chargeId =
    typeof intent.latest_charge === "string" ? intent.latest_charge : intent.latest_charge?.id;
  if (!chargeId) throw new Error("payment intent without charge");

  const { data: items, error } = await service()
    .from("commission_collection_items")
    .select("partner_id, destination_account, amount_minor, transfer_id")
    .eq("collection_id", collectionId);
  if (error) throw error;

  const collection = await loadCollection(collectionId);
  if (!collection) throw new Error("collection not found");

  const partners = new Map<string, { destination: string; amount: number; transferred: boolean }>();
  for (const item of items ?? []) {
    const current = partners.get(item.partner_id);
    partners.set(item.partner_id, {
      destination: item.destination_account,
      amount: (current?.amount ?? 0) + item.amount_minor,
      transferred: Boolean(item.transfer_id) || Boolean(current?.transferred),
    });
  }

  for (const [partnerId, share] of partners) {
    if (share.transferred) continue;
    const transfer = await stripe().transfers.create(
      {
        amount: share.amount,
        currency: collection.currency.toLowerCase(),
        destination: share.destination,
        source_transaction: chargeId,
        transfer_group: `collection_${collectionId}`,
        description: `Commissions — ${collection.period_month.slice(0, 7)}`,
        metadata: { collection_id: collectionId, partner_id: partnerId },
      },
      { idempotencyKey: `commission-transfer:${collectionId}:${partnerId}` },
    );
    const settled = await service().rpc("settle_commission_collection_partner", {
      p_collection_id: collectionId,
      p_partner_id: partnerId,
      p_transfer_id: transfer.id,
    });
    if (settled.error) throw settled.error;
    log.info("commission_collection.transferred", { collectionId, partnerId });
  }
}

export const commissionCollectionsService = {
  async getMandate(ctx: AuthedContext, rawOrgId: string): Promise<CommissionMandate | null> {
    const access = await requirePermission(ctx, rawOrgId, "payments.read");
    const row = await loadMandate(access.organizationId);
    return row
      ? { bankName: row.bank_name, bankLast4: row.bank_last4, createdAt: row.created_at }
      : null;
  },

  /** Stripe Checkout (setup mode) to sign or replace the SEPA mandate for commissions. */
  async startMandate(ctx: AuthedContext, rawOrgId: string): Promise<PayoutRedirect> {
    const access = await requireWrite(ctx, rawOrgId, "payments.create");
    const orgId = access.organizationId;
    const { data: organization, error } = await ctx.db
      .from("organizations")
      .select("commission_payout_mode")
      .eq("id", orgId)
      .single();
    if (error) throw error;
    if (organization.commission_payout_mode !== "stripe_connect") {
      throw new AppError("INVALID_STATE", "Choisissez d'abord le paiement via Reffo.");
    }
    const customer = await stripeCustomer(orgId);
    if (!customer) {
      throw new AppError("INVALID_STATE", "Activez d'abord votre abonnement.");
    }

    const page = commissionsPage(orgId);
    const session = await callStripe(ctx.log, "checkout.sessions.create", () =>
      stripe().checkout.sessions.create({
        mode: "setup",
        customer,
        currency: "eur",
        allowed_payment_method_types: ["sepa_debit"],
        locale: "fr",
        metadata: { kind: MANDATE_KIND, organization_id: orgId },
        setup_intent_data: {
          description: "Prélèvement mensuel des commissions apporteurs (Reffo)",
          metadata: { kind: MANDATE_KIND, organization_id: orgId },
        },
        success_url: `${page}?mandate=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${page}?mandate=canceled`,
      }),
    );
    if (!session.url) throw new AppError("SERVICE_UNAVAILABLE");
    ctx.log.info("commission_mandate.checkout_started", { organizationId: orgId });
    return { url: session.url };
  },

  /** On return from Checkout, before the webhook lands. */
  async syncMandate(ctx: AuthedContext, rawOrgId: string, sessionId: string): Promise<void> {
    const access = await requirePermission(ctx, rawOrgId, "payments.read");
    const session = await callStripe(ctx.log, "checkout.sessions.retrieve", () =>
      stripe().checkout.sessions.retrieve(sessionId, { expand: ["setup_intent.payment_method"] }),
    );
    if (session.metadata?.organization_id !== access.organizationId)
      throw new AppError("NOT_FOUND");
    await storeMandate(session, ctx.log);
  },

  async listCollections(ctx: AuthedContext, rawOrgId: string): Promise<CommissionCollection[]> {
    const access = await requirePermission(ctx, rawOrgId, "payments.read");
    const { data, error } = await ctx.db
      .from("commission_collections")
      .select(
        "id, period_month, currency, commissions_minor, fee_minor, total_minor, status, failure_reason, created_at, settled_at, commission_collection_items(partner_id)",
      )
      .eq("organization_id", access.organizationId)
      .order("created_at", { ascending: false })
      .limit(60);
    if (error) throw error;
    return (data ?? []).map((row) => ({
      id: row.id,
      periodMonth: row.period_month,
      currency: row.currency as CurrencyCode,
      commissionsMinor: row.commissions_minor,
      feeMinor: row.fee_minor,
      totalMinor: row.total_minor ?? row.commissions_minor + row.fee_minor,
      status: row.status,
      failureReason: row.failure_reason,
      partnerCount: new Set(row.commission_collection_items.map((i) => i.partner_id)).size,
      createdAt: row.created_at,
      settledAt: row.settled_at,
    }));
  },

  /**
   * Cron: debits every (company, past month) with collectable commissions, and resumes
   * transfers of succeeded debits left unfinished.
   */
  async run(log: Logger) {
    const summary = { charged: 0, resumed: 0, errors: 0 };

    const candidates = await service().rpc("commission_collection_candidates");
    if (candidates.error) throw candidates.error;
    for (const candidate of candidates.data ?? []) {
      try {
        const created = await service().rpc("create_commission_collection", {
          p_organization_id: candidate.organization_id,
          p_period_month: candidate.period_month,
          p_currency: candidate.currency,
        });
        if (created.error) throw created.error;
        if (!created.data) continue;
        const collection = await loadCollection(created.data);
        if (collection) {
          await charge(collection, log);
          summary.charged += 1;
        }
      } catch (error) {
        summary.errors += 1;
        log.error("commission_collection.run_failed", {
          organizationId: candidate.organization_id,
          cause: stripeMessage(error),
        });
      }
    }

    const pending = await service()
      .from("commission_collection_items")
      .select("collection_id, commission_collections!inner(status, stripe_payment_intent_id)")
      .is("transfer_id", null)
      .eq("commission_collections.status", "succeeded")
      .limit(200);
    if (pending.error) throw pending.error;
    const unfinished = new Map<string, string>();
    for (const row of pending.data ?? []) {
      const intentId = row.commission_collections.stripe_payment_intent_id;
      if (intentId) unfinished.set(row.collection_id, intentId);
    }
    for (const [collectionId, intentId] of unfinished) {
      try {
        const intent = await stripe().paymentIntents.retrieve(intentId);
        await succeedAndTransfer(collectionId, intent, log);
        summary.resumed += 1;
      } catch (error) {
        summary.errors += 1;
        log.error("commission_collection.resume_failed", {
          collectionId,
          cause: stripeMessage(error),
        });
      }
    }

    log.info("commission_collection.run", summary);
    return summary;
  },

  /** Webhook: checkout.session.completed of a mandate setup. */
  async handleCheckoutSession(session: Stripe.Checkout.Session, log: Logger) {
    if (session.metadata?.kind !== MANDATE_KIND) return null;
    return storeMandate(session, log);
  },

  /** Webhook: payment_intent.* of a monthly debit. */
  async handlePaymentIntent(event: Stripe.Event, log: Logger) {
    const intent = event.data.object as Stripe.PaymentIntent;
    if (intent.metadata?.kind !== COLLECTION_KIND) return null;
    const collectionId = intent.metadata.collection_id;
    const collection = collectionId ? await loadCollection(collectionId) : null;
    if (
      !collection ||
      (collection.stripe_payment_intent_id && collection.stripe_payment_intent_id !== intent.id)
    ) {
      log.warn("commission_collection.unknown_intent");
      return "ignored" as const;
    }
    if (!collection.stripe_payment_intent_id) {
      const { error } = await service()
        .from("commission_collections")
        .update({ stripe_payment_intent_id: intent.id })
        .eq("id", collection.id);
      if (error) throw error;
    }

    if (event.type === "payment_intent.succeeded") {
      await succeedAndTransfer(collection.id, intent, log);
      return "processed" as const;
    }
    if (
      event.type === "payment_intent.payment_failed" ||
      event.type === "payment_intent.canceled"
    ) {
      await failCollection(
        collection.id,
        intent.last_payment_error?.message ?? "Prélèvement refusé.",
        log,
      );
      return "processed" as const;
    }
    return "ignored" as const;
  },
};
