import "server-only";
import { isApiError } from "@reffo/api-client";
import { serverApi } from "@reffo/auth/server";
import type {
  PartnerBankAccount,
  CommissionStatement,
  CommissionStatementSummary,
  ApiSuccess,
  DealCommission,
  InvitationPreview,
  Me,
  MessagesPage,
  PartnerConversation,
  PartnerDeal,
  PartnerDealDetail,
  PartnerContract,
  PartnerDealType,
  PayoutAccount,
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

export const getDealCommission = cache((dealId: string) =>
  read<DealCommission | null>(`partner/deals/${encodeURIComponent(dealId)}/commission`),
);

export const listDealTypes = cache((partnerId: string) =>
  read<PartnerDealType[]>(`partner/relationships/${encodeURIComponent(partnerId)}/deal-types`),
);

export const listPendingInvitations = cache(() =>
  read<PendingPartnerInvitation[]>("partner/invitations"),
);

export const getPayoutAccount = cache(() => read<PayoutAccount>("partner/payout-account"));

/** Forces a refresh from Stripe (used when coming back from the onboarding). */
export async function syncPayoutAccount(): Promise<PayoutAccount> {
  const api = await serverApi("partner");
  try {
    return (await api.post<ApiSuccess<PayoutAccount>>("partner/payout-account/sync")).data;
  } catch (error) {
    if (isApiError(error) && error.status === 401) redirect("/sign-in");
    throw error;
  }
}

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

export const getRelationshipContract = cache((partnerId: string) =>
  read<PartnerContract | null>(`partner/relationships/${encodeURIComponent(partnerId)}/contract`),
);

/** Contract to sign before joining; null while the company has not signed it yet. */
export const getInvitationContract = cache((invitationId: string) =>
  read<PartnerContract | null>(`partner/invitations/${encodeURIComponent(invitationId)}/contract`),
);

export const listCommissionStatements = cache(() =>
  read<CommissionStatementSummary[]>("partner/commission-statements"),
);

export const getCommissionStatement = cache((statementId: string) =>
  read<CommissionStatement>(`partner/commission-statements/${encodeURIComponent(statementId)}`),
);

export const getBankAccount = cache(() => read<PartnerBankAccount | null>("partner/bank-account"));

export const listConversations = cache(() => read<PartnerConversation[]>("partner/conversations"));

/** Relationship ids with unread messages, to seed the navigation badge. */
export const listUnreadConversations = cache(() => read<string[]>("partner/conversations/unread"));

/** Latest page of a conversation; also marks it as read. */
export const getMessages = cache((partnerId: string) =>
  read<MessagesPage>(`partner/relationships/${encodeURIComponent(partnerId)}/messages`),
);
