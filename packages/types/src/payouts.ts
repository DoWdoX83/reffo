/**
 * - `not_started`: no Stripe account yet.
 * - `incomplete`: information still required by Stripe.
 * - `pending_verification`: everything submitted, Stripe is verifying.
 * - `active`: the partner can receive transfers and payouts.
 */
export type PayoutAccountStatus = "not_started" | "incomplete" | "pending_verification" | "active";

export type PayoutAccount = {
  status: PayoutAccountStatus;
  country: string | null;
  bankName: string | null;
  bankLast4: string | null;
  currency: string | null;
  requirementsDue: number;
  syncedAt: string | null;
};

export type PayoutRedirect = { url: string };

/** RIB document a partner uploads for off-platform payouts. */
export type PartnerBankAccount = {
  documentName: string;
  updatedAt: string;
};

/** Short-lived link to a stored file. */
export type FileLink = { url: string };
