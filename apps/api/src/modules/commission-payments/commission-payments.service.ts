import "server-only";
import type {
  CommissionDue,
  CommissionFeeSchedule,
  CommissionPayoutMode,
  CommissionStatement,
  CommissionStatementRef,
  CommissionStatementSummary,
  CurrencyCode,
  StatementPaymentMethod,
} from "@reffo/types";
import { createServiceClient } from "@reffo/database";
import {
  type CommissionPayoutModeInput,
  type PayCommissionStatementInput,
  uuidSchema,
} from "@reffo/validation";
import { databaseConfig, env } from "@/config/env";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";
import { requirePermission } from "@/modules/organizations/organizations.policy";

export type StatementRefRow = {
  id: string;
  number: string;
  period_month: string;
  paid_on: string;
};

type SummaryRow = StatementRefRow & {
  currency: CurrencyCode;
  total_minor: number;
  method: StatementPaymentMethod;
  deal_count?: number;
  organization_id?: string;
  organization_name?: string;
};

type ContentRow = {
  company: {
    name: string;
    legal_name: string | null;
    address: string | null;
    registration_number: string | null;
    vat_number: string | null;
  };
  partner: {
    display_name: string;
    kind: "individual" | "company";
    registration_number: string | null;
    vat_number: string | null;
    address: string | null;
    email: string | null;
  };
  lines: {
    deal_id: string;
    reference: string;
    title: string;
    signed_on: string;
    client_paid_on?: string | null;
    base_amount_minor: number | null;
    amount_minor: number;
  }[];
};

type DetailRow = SummaryRow & { reference: string | null; created_at: string; content: ContentRow };

const SUMMARY_COLUMNS =
  "id, number, period_month, paid_on, currency, total_minor, method, partner_id, partners(display_name), content->lines";

export function toStatementRef(
  row: StatementRefRow | null | undefined,
): CommissionStatementRef | null {
  if (!row?.id) return null;
  return { id: row.id, number: row.number, periodMonth: row.period_month, paidOn: row.paid_on };
}

function toSummary(row: SummaryRow): CommissionStatementSummary {
  return {
    ...toStatementRef(row)!,
    currency: row.currency,
    totalMinor: Number(row.total_minor),
    method: row.method,
    dealCount: Number(row.deal_count ?? 0),
    ...(row.organization_id
      ? { organizationId: row.organization_id, organizationName: row.organization_name }
      : {}),
  };
}

function toStatement(row: DetailRow): CommissionStatement {
  const { company, partner, lines } = row.content;
  return {
    ...toSummary({ ...row, deal_count: lines.length }),
    reference: row.reference,
    createdAt: row.created_at,
    company: {
      name: company.name,
      legalName: company.legal_name,
      address: company.address,
      registrationNumber: company.registration_number,
      vatNumber: company.vat_number,
    },
    partner: {
      displayName: partner.display_name,
      kind: partner.kind,
      registrationNumber: partner.registration_number,
      vatNumber: partner.vat_number,
      address: partner.address,
      email: partner.email,
    },
    lines: lines.map((line) => ({
      dealId: line.deal_id,
      reference: line.reference,
      title: line.title,
      signedOn: line.signed_on,
      clientPaidOn: line.client_paid_on ?? null,
      baseAmountMinor: line.base_amount_minor,
      amountMinor: Number(line.amount_minor),
    })),
  };
}

function id(raw: string | undefined) {
  const parsed = uuidSchema.safeParse(raw);
  if (!parsed.success) throw new AppError("NOT_FOUND");
  return parsed.data;
}

type CompanySummaryRow = SummaryRow & {
  partner_id: string;
  partners: { display_name: string } | null;
  lines: unknown[] | null;
};

function toCompanySummary(row: CompanySummaryRow): CommissionStatementSummary {
  return {
    ...toSummary({ ...row, deal_count: row.lines?.length ?? 0 }),
    partnerId: row.partner_id,
    partnerName: row.partners?.display_name ?? "",
  };
}

export const commissionPaymentsService = {
  async setPayoutMode(
    ctx: AuthedContext,
    rawOrgId: string,
    { mode, termsVersion, collectionDay }: CommissionPayoutModeInput,
  ): Promise<{ mode: CommissionPayoutMode }> {
    if (env().REFFO_ENV === "local") {
      // Local only: switch freely (the database locks the first choice).
      const access = await requirePermission(ctx, rawOrgId, "commission_rules.manage");
      const db = createServiceClient(databaseConfig());
      if (mode === "stripe_connect") {
        const accepted = await db.rpc("dev_accept_commission_payout_terms", {
          p_organization_id: access.organizationId,
          p_terms_version: termsVersion ?? "",
          p_collection_day: collectionDay ?? 0,
        });
        if (accepted.error) throw accepted.error;
      }
      const { error } = await db
        .from("organizations")
        .update({ commission_payout_mode: mode })
        .eq("id", access.organizationId);
      if (error) throw error;
      ctx.log.info("commissions.payout_mode_changed", {
        organizationId: access.organizationId,
        mode,
        local: true,
      });
      return { mode };
    }
    const orgId = id(rawOrgId);
    const { error } = await ctx.db.rpc("set_commission_payout_mode", {
      p_organization_id: orgId,
      p_mode: mode,
      p_terms_version: termsVersion,
      p_collection_day: collectionDay,
    });
    if (error) throw error;
    ctx.log.info("commissions.payout_mode_changed", { organizationId: orgId, mode });
    return { mode };
  },

  async setCollectionDay(
    ctx: AuthedContext,
    rawOrgId: string,
    { day }: { day: number },
  ): Promise<{ day: number }> {
    const orgId = id(rawOrgId);
    const { error } = await ctx.db.rpc("set_commission_collection_day", {
      p_organization_id: orgId,
      p_day: day,
    });
    if (error) throw error;
    return { day };
  },

  /** Published fee schedule and terms version of the payout mode via reffo. */
  async feeSchedule(ctx: AuthedContext, rawOrgId: string): Promise<CommissionFeeSchedule> {
    await requirePermission(ctx, rawOrgId, "commission_rules.read");
    const { data, error } = await ctx.db.from("commission_fee_schedule").select("*").single();
    if (error) throw error;
    return {
      termsVersion: data.terms_version,
      partnerRateBps: data.partner_rate_bps,
      partnerMinMinor: data.partner_min_minor,
      currency: data.currency as CurrencyCode,
    };
  },

  /** Commissions still to pay, per partner × month of signature. */
  async dues(ctx: AuthedContext, rawOrgId: string): Promise<CommissionDue[]> {
    const access = await requirePermission(ctx, rawOrgId, "commissions.read");
    const { data, error } = await ctx.db.rpc("organization_commission_dues", {
      p_organization_id: access.organizationId,
    });
    if (error) throw error;
    return (data ?? []).map((row) => ({
      partnerId: row.partner_id,
      partnerName: row.partner_name,
      periodMonth: row.period_month,
      currency: row.currency as CurrencyCode,
      dealCount: Number(row.deal_count),
      amountMinor: Number(row.amount_minor),
    }));
  },

  async listStatements(
    ctx: AuthedContext,
    rawOrgId: string,
  ): Promise<CommissionStatementSummary[]> {
    const access = await requirePermission(ctx, rawOrgId, "payments.read");
    const { data, error } = await ctx.db
      .from("commission_statements")
      .select(SUMMARY_COLUMNS)
      .eq("organization_id", access.organizationId)
      .order("period_month", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500);
    if (error) throw error;
    return (data ?? []).map((row) => toCompanySummary(row as unknown as CompanySummaryRow));
  },

  async getStatement(
    ctx: AuthedContext,
    rawOrgId: string,
    rawStatementId: string,
  ): Promise<CommissionStatement> {
    const access = await requirePermission(ctx, rawOrgId, "payments.read");
    const { data, error } = await ctx.db
      .from("commission_statements")
      .select(
        "id, number, period_month, paid_on, currency, total_minor, method, reference, created_at, content, partner_id",
      )
      .eq("organization_id", access.organizationId)
      .eq("id", id(rawStatementId))
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new AppError("NOT_FOUND");
    return {
      ...toStatement(data as unknown as DetailRow),
      partnerId: data.partner_id,
      partnerName: (data.content as unknown as ContentRow).partner.display_name,
    };
  },

  /** Off-platform: the company paid a partner's month itself. */
  async payStatement(
    ctx: AuthedContext,
    rawOrgId: string,
    input: PayCommissionStatementInput,
  ): Promise<CommissionStatement> {
    const orgId = id(rawOrgId);
    const { data, error } = await ctx.db.rpc("pay_commission_statement", {
      p_organization_id: orgId,
      p_partner_id: input.partnerId,
      p_period_month: input.periodMonth,
      p_currency: input.currency,
      p_paid_on: input.paidOn,
      p_reference: input.reference ?? "",
    });
    if (error) throw error;
    ctx.log.info("commissions.statement_paid", { organizationId: orgId, statementId: data });
    return this.getStatement(ctx, orgId, data);
  },

  async listForPartner(ctx: AuthedContext): Promise<CommissionStatementSummary[]> {
    const { data, error } = await ctx.db.rpc("partner_commission_statements");
    if (error) throw error;
    return ((data ?? []) as unknown as SummaryRow[]).map(toSummary);
  },

  async getForPartner(ctx: AuthedContext, rawStatementId: string): Promise<CommissionStatement> {
    const { data, error } = await ctx.db.rpc("partner_commission_statement", {
      p_statement_id: id(rawStatementId),
    });
    if (error) throw error;
    if (!data) throw new AppError("NOT_FOUND");
    return toStatement(data as unknown as DetailRow);
  },
};
