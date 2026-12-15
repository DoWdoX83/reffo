import "server-only";
import { isApiError } from "@reffo/api-client";
import { serverApi } from "@reffo/auth/server";
import type {
  AnalyticsPeriod,
  ApiList,
  BillingHistory,
  ApiSuccess,
  CommissionCollection,
  CommissionDue,
  CommissionFeeSchedule,
  CommissionMandate,
  CommissionRule,
  CommissionStatement,
  CommissionStatementSummary,
  CompanyConversation,
  CompanyDeal,
  CompanyDealDetail,
  CrmDelivery,
  CrmIntegration,
  InvitationPreview,
  OrganizationTeam,
  PartnerBankAccount,
  PartnerContract,
  PipelineStage,
  Me,
  MessagesPage,
  OrganizationAnalytics,
  OrganizationDashboard,
  OrganizationDetail,
  PartnerDetail,
  PartnerSummary,
} from "@reffo/types";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

/**
 * Server-side reads through the API. Authentication failures send the user back to
 * sign-in; unknown or foreign resources render a 404 (the API answers 404 for both).
 */
async function read<T>(path: string): Promise<T> {
  return (await readEnvelope<ApiSuccess<T>>(path)).data;
}

async function readEnvelope<T>(
  path: string,
  query?: Record<string, string | number | undefined>,
): Promise<T> {
  const api = await serverApi("company");
  try {
    return await api.get<T>(path, { query });
  } catch (error) {
    if (isApiError(error) && error.status === 401) redirect("/sign-in");
    if (isApiError(error) && error.status === 404) notFound();
    throw error;
  }
}

export const getMe = cache(() => read<Me>("me"));

export const getOrganization = cache((organizationId: string) =>
  read<OrganizationDetail>(`organizations/${encodeURIComponent(organizationId)}`),
);

/** False when the organization has no active subscription: the app shows a locked preview. */
export function hasFullAccess(organization: OrganizationDetail) {
  return organization.entitlements.access === "full";
}

/**
 * Pages needed to wind down a relationship (pending commissions, messages) stay reachable
 * in read-only; only suspended organizations are sent back home.
 */
export async function requireSettleAccess(organizationId: string) {
  const organization = await getOrganization(organizationId);
  if (organization.entitlements.access === "suspended") redirect(`/o/${organizationId}`);
  return organization;
}

/** Sends organizations without an active subscription back to the locked home page. */
export async function requireFullAccess(organizationId: string) {
  const organization = await getOrganization(organizationId);
  if (!hasFullAccess(organization)) redirect(`/o/${organizationId}`);
  return organization;
}

export const getDashboard = cache((organizationId: string) =>
  read<OrganizationDashboard>(`organizations/${encodeURIComponent(organizationId)}/dashboard`),
);

export const getAnalytics = cache(
  async (organizationId: string, period: AnalyticsPeriod) =>
    (
      await readEnvelope<ApiSuccess<OrganizationAnalytics>>(
        `organizations/${encodeURIComponent(organizationId)}/analytics`,
        { period },
      )
    ).data,
);

export const getBillingHistory = cache((organizationId: string) =>
  read<BillingHistory>(`organizations/${encodeURIComponent(organizationId)}/billing/history`),
);

export function listPartners(
  organizationId: string,
  query: { page?: number; search?: string; pageSize?: number },
) {
  return readEnvelope<ApiList<PartnerSummary>>(
    `organizations/${encodeURIComponent(organizationId)}/partners`,
    query,
  );
}

export const listDeals = cache((organizationId: string) =>
  read<CompanyDeal[]>(`organizations/${encodeURIComponent(organizationId)}/deals`),
);

export const listPipelineStages = cache((organizationId: string) =>
  read<PipelineStage[]>(`organizations/${encodeURIComponent(organizationId)}/deals/stages`),
);

export const getDeal = cache((organizationId: string, dealId: string) =>
  read<CompanyDealDetail>(
    `organizations/${encodeURIComponent(organizationId)}/deals/${encodeURIComponent(dealId)}`,
  ),
);

export const listCommissionRules = cache((organizationId: string) =>
  read<CommissionRule[]>(`organizations/${encodeURIComponent(organizationId)}/commission-rules`),
);

export const getPartnerContract = cache((organizationId: string, partnerId: string) =>
  read<PartnerContract | null>(
    `organizations/${encodeURIComponent(organizationId)}/partners/${encodeURIComponent(partnerId)}/contract`,
  ),
);

export const getPartner = cache((organizationId: string, partnerId: string) =>
  read<PartnerDetail>(
    `organizations/${encodeURIComponent(organizationId)}/partners/${encodeURIComponent(partnerId)}`,
  ),
);

export const listCommissionDues = cache((organizationId: string) =>
  read<CommissionDue[]>(`organizations/${encodeURIComponent(organizationId)}/commission-dues`),
);

export const listCommissionStatements = cache((organizationId: string) =>
  read<CommissionStatementSummary[]>(
    `organizations/${encodeURIComponent(organizationId)}/commission-statements`,
  ),
);

export const getCommissionStatement = cache((organizationId: string, statementId: string) =>
  read<CommissionStatement>(
    `organizations/${encodeURIComponent(organizationId)}/commission-statements/${encodeURIComponent(statementId)}`,
  ),
);

export const getPartnerBankAccount = cache((organizationId: string, partnerId: string) =>
  read<PartnerBankAccount | null>(
    `organizations/${encodeURIComponent(organizationId)}/partners/${encodeURIComponent(partnerId)}/bank-account`,
  ),
);

export const getCommissionMandate = cache((organizationId: string) =>
  read<CommissionMandate | null>(
    `organizations/${encodeURIComponent(organizationId)}/commission-mandate`,
  ),
);

export const listCommissionCollections = cache((organizationId: string) =>
  read<CommissionCollection[]>(
    `organizations/${encodeURIComponent(organizationId)}/commission-collections`,
  ),
);

/** Stores the mandate on return from Stripe Checkout (before the webhook lands). */
export async function syncCommissionMandate(organizationId: string, sessionId: string) {
  const api = await serverApi("company");
  try {
    await api.post(`organizations/${encodeURIComponent(organizationId)}/commission-mandate/sync`, {
      body: { sessionId },
    });
  } catch (error) {
    if (isApiError(error) && error.status === 401) redirect("/sign-in");
    throw error;
  }
}

export const getCommissionFeeSchedule = cache((organizationId: string) =>
  read<CommissionFeeSchedule>(
    `organizations/${encodeURIComponent(organizationId)}/commission-fee-schedule`,
  ),
);

export const listConversations = cache((organizationId: string) =>
  read<CompanyConversation[]>(`organizations/${encodeURIComponent(organizationId)}/conversations`),
);

export const listUnreadConversations = cache((organizationId: string) =>
  read<string[]>(`organizations/${encodeURIComponent(organizationId)}/conversations/unread`),
);

export const getMessages = cache((organizationId: string, partnerId: string) =>
  read<MessagesPage>(
    `organizations/${encodeURIComponent(organizationId)}/partners/${encodeURIComponent(partnerId)}/messages`,
  ),
);

export const getTeam = cache((organizationId: string) =>
  read<OrganizationTeam>(`organizations/${encodeURIComponent(organizationId)}/members`),
);

/** Public preview; null when the token is unknown or malformed. */
export async function getInvitationPreview(token: string): Promise<InvitationPreview | null> {
  const api = await serverApi("company");
  try {
    return (
      await api.get<ApiSuccess<InvitationPreview>>(`invitations/${encodeURIComponent(token)}`)
    ).data;
  } catch (error) {
    if (isApiError(error) && error.status < 500) return null;
    throw error;
  }
}

export const getCrmIntegration = cache((organizationId: string) =>
  read<CrmIntegration | null>(
    `organizations/${encodeURIComponent(organizationId)}/crm-integration`,
  ),
);

export const listCrmDeliveries = cache((organizationId: string) =>
  read<CrmDelivery[]>(
    `organizations/${encodeURIComponent(organizationId)}/crm-integration/deliveries`,
  ),
);
