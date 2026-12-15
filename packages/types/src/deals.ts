import type { DealCommission } from "./commissions";
import type { CurrencyCode, StageCategory } from "./organizations";

/** A deal as seen by the partner who brought it (no internal data). */
export type PartnerDeal = {
  id: string;
  organizationId: string;
  organizationName: string;
  partnerId: string;
  reference: string;
  title: string;
  prospectName: string;
  prospectCompany: string | null;
  dealType: string | null;
  stageName: string;
  stageCategory: StageCategory;
  estimatedAmountMinor: number | null;
  currency: CurrencyCode;
  createdAt: string;
  updatedAt: string;
};

export type DealStageEvent = { stageName: string; stageCategory: StageCategory; at: string };

export type PartnerDealDetail = PartnerDeal & {
  prospectEmail: string | null;
  prospectPhone: string | null;
  description: string | null;
  source: "company" | "partner";
  history: DealStageEvent[];
};

export type PartnerDealType = { id: string; name: string };

/** A pending partner invitation addressed to the signed-in user. */
export type PendingPartnerInvitation = {
  id: string;
  partnerId: string;
  /** Contract to sign before joining (null if the company has not signed one yet). */
  contractId: string | null;
  organizationName: string;
  partnerDisplayName: string;
  expiresAt: string;
  createdAt: string;
};

/** Public preview of an invitation link (no authentication). */
export type InvitationPreview = {
  kind: "member" | "partner";
  status: "pending" | "accepted" | "revoked" | "expired";
  organizationName: string;
  partnerDisplayName: string | null;
  emailHint: string;
  expiresAt: string;
  /** Whether the signed-in user's e-mail is the invited one; null when signed out. */
  forCurrentUser: boolean | null;
  /** Only when `forCurrentUser` is true. */
  invitationId: string | null;
};

/** A partner invitation link created by the company, to share with the partner. */
export type PartnerInvitationSent = {
  email: string;
  expiresAt: string;
  emailed: boolean;
  /** Invitation link, returned outside production only (no e-mail is sent there). */
  devUrl?: string;
};

export type PipelineStage = {
  id: string;
  name: string;
  category: StageCategory;
  position: number;
};

/** A deal in the company's list. */
export type CompanyDeal = {
  id: string;
  reference: string;
  title: string;
  prospectName: string;
  prospectCompany: string | null;
  partnerId: string;
  partnerName: string;
  dealType: string | null;
  stageId: string;
  source: "company" | "partner";
  estimatedAmountMinor: number | null;
  /** Amount entered when the deal was signed. */
  finalAmountMinor: number | null;
  currency: CurrencyCode;
  createdAt: string;
  /** null until the deal is signed, or when the caller cannot read commissions. */
  commission: DealCommission | null;
};

export type CompanyDealDetail = CompanyDeal & {
  prospectEmail: string | null;
  prospectPhone: string | null;
  description: string | null;
  history: DealStageEvent[];
};
