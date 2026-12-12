import type { Tables } from "@reffo/database/types";
import type {
  CurrencyCode,
  OrganizationAnalytics,
  OrganizationDashboard,
  OrganizationDetail,
  StageCategory,
} from "@reffo/types";
import type { OrganizationAccess } from "./organizations.policy";

/** Shape returned by public.get_organization_dashboard (blocks absent without permission). */
export type RawDashboard = {
  active_partners: number;
  deals_in_progress?: number;
  revenue_ytd_minor?: number;
  revenue_prev_ytd_minor?: number;
  recent_deals?: {
    id: string;
    reference: string;
    title: string;
    created_at: string;
    deal_type: string | null;
    partner_name: string;
    stage_name: string;
    stage_category: StageCategory;
    commission_minor: number | null;
    currency: CurrencyCode;
  }[];
  commissions_to_pay_minor?: number;
  commissions_ytd?: { paid_minor: number; to_pay_minor: number; pending_minor: number };
};

export function toOrganizationDashboard(raw: RawDashboard): OrganizationDashboard {
  return {
    activePartners: Number(raw.active_partners ?? 0),
    deals:
      raw.deals_in_progress === undefined
        ? null
        : {
            inProgress: Number(raw.deals_in_progress),
            revenueYtdMinor: Number(raw.revenue_ytd_minor ?? 0),
            revenuePrevYtdMinor: Number(raw.revenue_prev_ytd_minor ?? 0),
            recent: (raw.recent_deals ?? []).map((d) => ({
              id: d.id,
              reference: d.reference,
              title: d.title,
              dealType: d.deal_type,
              partnerName: d.partner_name,
              stageName: d.stage_name,
              stageCategory: d.stage_category,
              commissionMinor: d.commission_minor === null ? null : Number(d.commission_minor),
              currency: d.currency,
              createdAt: d.created_at,
            })),
          },
    commissions:
      raw.commissions_to_pay_minor === undefined
        ? null
        : {
            toPayMinor: Number(raw.commissions_to_pay_minor),
            ytd: {
              paidMinor: Number(raw.commissions_ytd?.paid_minor ?? 0),
              toPayMinor: Number(raw.commissions_ytd?.to_pay_minor ?? 0),
              pendingMinor: Number(raw.commissions_ytd?.pending_minor ?? 0),
            },
          },
  };
}

type OrganizationRow = Pick<
  Tables<"organizations">,
  | "id"
  | "name"
  | "slug"
  | "industry"
  | "default_currency"
  | "commission_payout_mode"
  | "commission_collection_day"
  | "commission_collection_day_next"
  | "commission_collection_day_next_from"
  | "country"
  | "status"
  | "onboarding_completed_at"
  | "created_at"
>;

/** v1 projection of an organization for its internal members. */
export function toOrganizationDetail(
  row: OrganizationRow,
  role: OrganizationDetail["role"],
  access: OrganizationAccess,
  stats: OrganizationDetail["stats"],
  billing: OrganizationDetail["billing"],
): OrganizationDetail {
  const currentMonth = `${new Date().toISOString().slice(0, 7)}-01`;
  const next =
    row.commission_collection_day_next !== null && row.commission_collection_day_next_from !== null
      ? { day: row.commission_collection_day_next, from: row.commission_collection_day_next_from }
      : null;
  const nextInForce = next !== null && next.from <= currentMonth;
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    industry: row.industry,
    defaultCurrency: row.default_currency as CurrencyCode,
    commissionPayoutMode: row.commission_payout_mode,
    commissionCollectionDay: nextInForce ? next.day : row.commission_collection_day,
    commissionCollectionDayNext: nextInForce ? null : next,
    country: row.country,
    status: row.status,
    onboardingCompletedAt: row.onboarding_completed_at,
    createdAt: row.created_at,
    role,
    permissions: [...access.permissions].sort(),
    entitlements: access.entitlements,
    stats,
    billing,
  };
}

/** Shape returned by public.get_organization_analytics (commission keys absent without permission). */
export type RawAnalytics = {
  period: { from: string | null; previous_from: string | null };
  received: number;
  received_prev: number | null;
  signed: number;
  signed_prev: number | null;
  lost: number;
  client_paid: number;
  revenue_minor: number;
  revenue_prev_minor: number | null;
  avg_days_to_sign: number | null;
  open_count: number;
  open_value_minor: number;
  active_partners: number;
  funnel: { received: number; in_progress: number; signed: number; client_paid: number };
  monthly: { month: string; received: number; signed: number; revenue_minor: number }[];
  partners: {
    id: string;
    name: string;
    received: number;
    signed: number;
    revenue_minor: number;
    commission_minor: number | null;
  }[];
  commissions_minor?: number;
  commissions_prev_minor?: number | null;
  commissions_paid_minor?: number;
};

const nullableNumber = (value: number | string | null | undefined) =>
  value === null || value === undefined ? null : Number(value);

export function toOrganizationAnalytics(raw: RawAnalytics): OrganizationAnalytics {
  return {
    period: { from: raw.period.from, previousFrom: raw.period.previous_from },
    received: Number(raw.received),
    receivedPrev: nullableNumber(raw.received_prev),
    signed: Number(raw.signed),
    signedPrev: nullableNumber(raw.signed_prev),
    lost: Number(raw.lost),
    clientPaid: Number(raw.client_paid),
    revenueMinor: Number(raw.revenue_minor),
    revenuePrevMinor: nullableNumber(raw.revenue_prev_minor),
    avgDaysToSign: nullableNumber(raw.avg_days_to_sign),
    openCount: Number(raw.open_count),
    openValueMinor: Number(raw.open_value_minor),
    activePartners: Number(raw.active_partners),
    funnel: {
      received: Number(raw.funnel.received),
      inProgress: Number(raw.funnel.in_progress),
      signed: Number(raw.funnel.signed),
      clientPaid: Number(raw.funnel.client_paid),
    },
    monthly: (raw.monthly ?? []).map((m) => ({
      month: m.month,
      received: Number(m.received),
      signed: Number(m.signed),
      revenueMinor: Number(m.revenue_minor),
    })),
    partners: raw.partners.map((p) => ({
      id: p.id,
      name: p.name,
      received: Number(p.received),
      signed: Number(p.signed),
      revenueMinor: Number(p.revenue_minor),
      commissionMinor: nullableNumber(p.commission_minor),
    })),
    commissions:
      raw.commissions_minor === undefined
        ? null
        : {
            totalMinor: Number(raw.commissions_minor),
            prevMinor: nullableNumber(raw.commissions_prev_minor),
            paidMinor: Number(raw.commissions_paid_minor ?? 0),
          },
  };
}
