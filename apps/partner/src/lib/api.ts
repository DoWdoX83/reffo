import "server-only";
import { isApiError } from "@reffo/api-client";
import { serverApi } from "@reffo/auth/server";
import type {
  ApiSuccess,
  InvitationPreview,
  Me,
  PartnerDeal,
  PartnerDealDetail,
  PartnerDealType,
  PendingPartnerInvitation,
} from "@reffo/types";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";

/**
 * Server-side reads through the API. Authentication failures send the user back to
 * sign-in; unknown or foreign resources render a 404 (the API answers 404 for both).
 */
async function read<T>(path: string): Promise<T> {
  const api = await serverApi("partner");
  try {
    return (await api.get<ApiSuccess<T>>(path)).data;
  } catch (error) {
    if (isApiError(error) && error.status === 401) redirect("/sign-in");
    if (isApiError(error) && error.status === 404) notFound();
    throw error;
  }
}

export const getMe = cache(() => read<Me>("me"));

export const listDeals = cache(() => read<PartnerDeal[]>("partner/deals"));

export const getDeal = cache((dealId: string) =>
  read<PartnerDealDetail>(`partner/deals/${encodeURIComponent(dealId)}`),
);

export const listDealTypes = cache((partnerId: string) =>
  read<PartnerDealType[]>(`partner/relationships/${encodeURIComponent(partnerId)}/deal-types`),
);

export const listPendingInvitations = cache(() =>
  read<PendingPartnerInvitation[]>("partner/invitations"),
);

/** Public preview; null when the link is unknown or malformed. */
export async function getInvitationPreview(token: string): Promise<InvitationPreview | null> {
  const api = await serverApi("partner");
  try {
    return (
      await api.get<ApiSuccess<InvitationPreview>>(`invitations/${encodeURIComponent(token)}`)
    ).data;
  } catch (error) {
    if (isApiError(error) && error.status < 500) return null;
    throw error;
  }
}
