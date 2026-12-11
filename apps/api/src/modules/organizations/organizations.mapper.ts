import type { Tables } from "@reffo/database/types";
import type {
  CurrencyCode,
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
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    industry: row.industry,
    defaultCurrency: row.default_currency as CurrencyCode,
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
