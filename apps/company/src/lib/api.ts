import "server-only";
import { isApiError } from "@reffo/api-client";
import { serverApi } from "@reffo/auth/server";
import type {
  ApiList,
  BillingHistory,
  ApiSuccess,
  CompanyDeal,
  PipelineStage,
  Me,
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

/** Sends organizations without an active subscription back to the locked home page. */
export async function requireFullAccess(organizationId: string) {
  const organization = await getOrganization(organizationId);
  if (!hasFullAccess(organization)) redirect(`/o/${organizationId}`);
  return organization;
}

export const getDashboard = cache((organizationId: string) =>
  read<OrganizationDashboard>(`organizations/${encodeURIComponent(organizationId)}/dashboard`),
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

export const getPartner = cache((organizationId: string, partnerId: string) =>
  read<PartnerDetail>(
    `organizations/${encodeURIComponent(organizationId)}/partners/${encodeURIComponent(partnerId)}`,
  ),
);
