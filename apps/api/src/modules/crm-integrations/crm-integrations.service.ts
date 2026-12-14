import "server-only";
import { randomUUID } from "node:crypto";
import { createServiceClient, type DbClient } from "@reffo/database";
import type { Json, Tables } from "@reffo/database/types";
import type {
  CrmDelivery,
  CrmDeliveryTrigger,
  CrmFieldMapping,
  CrmIntegration,
} from "@reffo/types";
import {
  buildCrmPayload,
  crmIntegrationSchema,
  uuidSchema,
  type CrmFieldSource,
  type CrmIntegrationInput,
} from "@reffo/validation";
import { databaseConfig, env } from "@/config/env";
import { AppError } from "@/errors/app-error";
import { assertPublicUrl, postWebhook } from "@/integrations/webhook";
import type { AuthedContext } from "@/lib/http/route";
import type { Logger } from "@/lib/logger";
import { decryptSecret, encryptSecret } from "@/lib/secret-box";
import { requirePermission, requireWrite } from "@/modules/organizations/organizations.policy";

type IntegrationRow = Tables<"crm_integrations">;
type DeliveryRow = Tables<"crm_deliveries">;
type Values = Record<CrmFieldSource, string | number | null>;

const EVENT = "deal.submitted";
const DELIVERIES_SHOWN = 20;

let client: DbClient | undefined;
const service = () => (client ??= createServiceClient(databaseConfig()));

function parseId(raw: string) {
  const id = uuidSchema.safeParse(raw);
  if (!id.success) throw new AppError("NOT_FOUND");
  return id.data;
}

function toIntegration(row: IntegrationRow): CrmIntegration {
  return {
    enabled: row.enabled,
    endpointUrl: row.endpoint_url,
    hasToken: row.token_ciphertext !== null,
    tokenHint: row.token_hint ? `••••${row.token_hint}` : null,
    fieldMapping: row.field_mapping as CrmFieldMapping[],
    updatedAt: row.updated_at,
  };
}

function toDelivery(row: DeliveryRow, reference: string | null): CrmDelivery {
  return {
    id: row.id,
    dealId: row.deal_id,
    dealReference: reference,
    trigger: row.trigger as CrmDeliveryTrigger,
    status: row.status as CrmDelivery["status"],
    httpStatus: row.http_status,
    error: row.error,
    durationMs: row.duration_ms,
    requestBody: row.request_body,
    responseExcerpt: row.response_excerpt,
    createdAt: row.created_at,
  };
}

function dealUrl(organizationId: string, dealId: string) {
  return `${env().NEXT_PUBLIC_COMPANY_APP_URL}/o/${organizationId}/deals/${dealId}`;
}

async function dealValues(dealId: string): Promise<{ organizationId: string; values: Values }> {
  const db = service();
  const { data: deal, error } = await db
    .from("deals")
    .select(
      "id, organization_id, partner_id, deal_type_id, reference, title, description, estimated_amount_minor, currency, created_at, prospect_name, prospect_company, prospect_email, prospect_phone",
    )
    .eq("id", dealId)
    .single();
  if (error) throw error;
  const [partner, dealType, organization] = await Promise.all([
    deal.partner_id
      ? db
          .from("partners")
          .select("id, display_name, email, phone")
          .eq("id", deal.partner_id)
          .single()
      : null,
    deal.deal_type_id
      ? db.from("deal_types").select("name").eq("id", deal.deal_type_id).single()
      : null,
    db.from("organizations").select("name").eq("id", deal.organization_id).single(),
  ]);
  return {
    organizationId: deal.organization_id,
    values: {
      "deal.id": deal.id,
      "deal.reference": deal.reference,
      "deal.title": deal.title,
      "deal.description": deal.description,
      "deal.type": dealType?.data?.name ?? null,
      "deal.estimatedAmount":
        deal.estimated_amount_minor === null ? null : deal.estimated_amount_minor / 100,
      "deal.currency": deal.currency,
      "deal.createdAt": deal.created_at,
      "deal.url": dealUrl(deal.organization_id, deal.id),
      "prospect.name": deal.prospect_name,
      "prospect.company": deal.prospect_company,
      "prospect.email": deal.prospect_email,
      "prospect.phone": deal.prospect_phone,
      "partner.id": partner?.data?.id ?? null,
      "partner.name": partner?.data?.display_name ?? null,
      "partner.email": partner?.data?.email ?? null,
      "partner.phone": partner?.data?.phone ?? null,
      "organization.name": organization.data?.name ?? null,
    },
  };
}

function sampleValues(organizationId: string, organizationName: string | null): Values {
  const id = "00000000-0000-4000-8000-000000000000";
  return {
    "deal.id": id,
    "deal.reference": "AFF-TEST",
    "deal.title": "Rénovation de toiture",
    "deal.description": "Envoi de test depuis Reffo.",
    "deal.type": "Travaux",
    "deal.estimatedAmount": 12500,
    "deal.currency": "EUR",
    "deal.createdAt": new Date().toISOString(),
    "deal.url": dealUrl(organizationId, id),
    "prospect.name": "Camille Martin",
    "prospect.company": "Martin & Fils",
    "prospect.email": "camille.martin@example.com",
    "prospect.phone": "+33 6 12 34 56 78",
    "partner.id": id,
    "partner.name": "Jean Dupont",
    "partner.email": "jean.dupont@example.com",
    "partner.phone": "+33 6 98 76 54 32",
    "organization.name": organizationName,
  };
}

async function loadIntegration(organizationId: string) {
  const { data, error } = await service()
    .from("crm_integrations")
    .select("*")
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Sends `body` and records the attempt. Never throws on CRM failures. */
async function deliver(
  integration: IntegrationRow,
  body: unknown,
  options: { trigger: CrmDeliveryTrigger; dealId: string | null; log: Logger },
): Promise<DeliveryRow> {
  const id = randomUUID();
  const headers: Record<string, string> = {
    "X-Reffo-Event": options.trigger === "test" ? "test" : EVENT,
    "X-Reffo-Delivery": id,
  };
  if (options.dealId) headers["Idempotency-Key"] = `${EVENT}:${options.dealId}`;
  let tokenError: string | null = null;
  if (integration.token_ciphertext) {
    try {
      headers.Authorization = `Bearer ${decryptSecret(integration.token_ciphertext)}`;
    } catch {
      tokenError = "Le jeton enregistré est illisible : saisissez-le à nouveau.";
    }
  }
  const result = tokenError
    ? { ok: false, httpStatus: null, error: tokenError, durationMs: 0, responseExcerpt: null }
    : await postWebhook(integration.endpoint_url, body, headers);

  const { data, error } = await service()
    .from("crm_deliveries")
    .insert({
      id,
      organization_id: integration.organization_id,
      deal_id: options.dealId,
      trigger: options.trigger,
      status: result.ok ? "succeeded" : "failed",
      http_status: result.httpStatus,
      error: result.error,
      duration_ms: result.durationMs,
      request_body: body as Json,
      response_excerpt: result.responseExcerpt,
    })
    .select("*")
    .single();
  if (error) throw error;
  options.log[result.ok ? "info" : "warn"]("crm.delivery", {
    organizationId: integration.organization_id,
    deliveryId: id,
    trigger: options.trigger,
    httpStatus: result.httpStatus,
    ok: result.ok,
  });
  return data;
}

async function referenceOf(dealId: string | null) {
  if (!dealId) return null;
  const { data } = await service().from("deals").select("reference").eq("id", dealId).maybeSingle();
  return data?.reference ?? null;
}

async function audit(
  ctx: AuthedContext,
  organizationId: string,
  action: string,
  metadata: Record<string, Json>,
) {
  const { error } = await ctx.db.rpc("record_audit_event", {
    p_organization_id: organizationId,
    p_action: action,
    p_entity_type: "crm_integration",
    p_entity_id: organizationId,
    p_metadata: metadata,
  });
  if (error) ctx.log.warn("audit.failed", { action, code: error.code });
}

export const crmIntegrationsService = {
  async get(ctx: AuthedContext, rawOrgId: string): Promise<CrmIntegration | null> {
    const { organizationId } = await requirePermission(ctx, parseId(rawOrgId), "settings.manage");
    const row = await loadIntegration(organizationId);
    return row ? toIntegration(row) : null;
  },

  async save(
    ctx: AuthedContext,
    rawOrgId: string,
    rawInput: CrmIntegrationInput,
  ): Promise<CrmIntegration> {
    const { organizationId } = await requireWrite(ctx, parseId(rawOrgId), "settings.manage");
    const input = crmIntegrationSchema.parse(rawInput);
    const refused = await assertPublicUrl(input.endpointUrl);
    if (refused) {
      throw new AppError("VALIDATION_ERROR", undefined, [
        { path: "endpointUrl", code: "custom", message: refused },
      ]);
    }
    const existing = await loadIntegration(organizationId);
    const token =
      input.token !== undefined
        ? { token_ciphertext: encryptSecret(input.token), token_hint: input.token.slice(-4) }
        : input.removeToken
          ? { token_ciphertext: null, token_hint: null }
          : {};
    const { data, error } = await service()
      .from("crm_integrations")
      .upsert({
        organization_id: organizationId,
        enabled: input.enabled,
        endpoint_url: input.endpointUrl,
        field_mapping: input.fieldMapping as Json,
        updated_by: ctx.user.id,
        ...(existing ? {} : { token_ciphertext: null, token_hint: null }),
        ...token,
      })
      .select("*")
      .single();
    if (error) throw error;
    await audit(
      ctx,
      organizationId,
      existing ? "crm_integration.updated" : "crm_integration.created",
      {
        enabled: input.enabled,
        endpoint_host: new URL(input.endpointUrl).host,
        fields: input.fieldMapping.length,
        token: input.token !== undefined ? "replaced" : input.removeToken ? "removed" : "unchanged",
      },
    );
    return toIntegration(data);
  },

  async remove(ctx: AuthedContext, rawOrgId: string): Promise<void> {
    const { organizationId } = await requireWrite(ctx, parseId(rawOrgId), "settings.manage");
    const db = service();
    const { error } = await db
      .from("crm_integrations")
      .delete()
      .eq("organization_id", organizationId);
    if (error) throw error;
    await db.from("crm_deliveries").delete().eq("organization_id", organizationId);
    await audit(ctx, organizationId, "crm_integration.deleted", {});
  },

  async test(ctx: AuthedContext, rawOrgId: string): Promise<CrmDelivery> {
    const { organizationId } = await requireWrite(ctx, parseId(rawOrgId), "settings.manage");
    const integration = await loadIntegration(organizationId);
    if (!integration) throw new AppError("INVALID_STATE", "Enregistrez d'abord la configuration.");
    const { data: organization } = await service()
      .from("organizations")
      .select("name")
      .eq("id", organizationId)
      .single();
    const body = buildCrmPayload(
      integration.field_mapping as CrmFieldMapping[],
      sampleValues(organizationId, organization?.name ?? null),
    );
    const row = await deliver(integration, body, { trigger: "test", dealId: null, log: ctx.log });
    return toDelivery(row, null);
  },

  async deliveries(ctx: AuthedContext, rawOrgId: string): Promise<CrmDelivery[]> {
    const { organizationId } = await requirePermission(ctx, parseId(rawOrgId), "settings.manage");
    const db = service();
    const { data, error } = await db
      .from("crm_deliveries")
      .select("*")
      .eq("organization_id", organizationId)
      .order("created_at", { ascending: false })
      .limit(DELIVERIES_SHOWN);
    if (error) throw error;
    const dealIds = [...new Set(data.map((d) => d.deal_id).filter((id): id is string => !!id))];
    const { data: deals } = dealIds.length
      ? await db.from("deals").select("id, reference").in("id", dealIds)
      : { data: [] };
    const references = new Map((deals ?? []).map((d) => [d.id, d.reference]));
    return data.map((row) =>
      toDelivery(row, row.deal_id ? (references.get(row.deal_id) ?? null) : null),
    );
  },

  async retry(ctx: AuthedContext, rawOrgId: string, rawDeliveryId: string): Promise<CrmDelivery> {
    const { organizationId } = await requireWrite(ctx, parseId(rawOrgId), "settings.manage");
    const db = service();
    const { data: previous, error } = await db
      .from("crm_deliveries")
      .select("*")
      .eq("organization_id", organizationId)
      .eq("id", parseId(rawDeliveryId))
      .maybeSingle();
    if (error) throw error;
    if (!previous) throw new AppError("NOT_FOUND");
    const integration = await loadIntegration(organizationId);
    if (!integration) throw new AppError("INVALID_STATE", "Aucune intégration n'est configurée.");
    const row = await deliver(integration, previous.request_body, {
      trigger: previous.trigger === "test" ? "test" : "retry",
      dealId: previous.deal_id,
      log: ctx.log,
    });
    return toDelivery(row, await referenceOf(row.deal_id));
  },

  /** Called after a partner submits a deal (in the background: never throws). */
  async deliverDealSubmitted(dealId: string, log: Logger): Promise<void> {
    try {
      const { organizationId, values } = await dealValues(dealId);
      const integration = await loadIntegration(organizationId);
      if (!integration?.enabled) return;
      const body = buildCrmPayload(integration.field_mapping as CrmFieldMapping[], values);
      await deliver(integration, body, { trigger: "deal.submitted", dealId, log });
    } catch (error) {
      log.error("crm.delivery_crashed", {
        dealId,
        error: error instanceof Error ? error.message : String(error),
      });
    }
  },
};
