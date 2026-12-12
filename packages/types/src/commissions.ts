import type { CurrencyCode } from "./organizations";

/** `tiered`: amount set by tiers ("paliers"); `margin_percentage` is no longer offered. */
export type CommissionBasis = "revenue_percentage" | "fixed" | "tiered" | "margin_percentage";

/** What selects the tier: the deal's rank, or the revenue brought (this deal included). */
export type CommissionTierMetric = "deal_count" | "revenue";
/** Progressive: each deal at its own tier. Retroactive: earlier deals of the period are topped up. */
export type CommissionTierMode = "progressive" | "retroactive";
/** When the deal counter / cumulative revenue restarts. */
export type CommissionTierPeriod = "none" | "month" | "quarter" | "year";

export type CommissionTier = {
  /** Deal rank (deal_count, first tier = 1) or revenue in minor units (revenue, first tier = 0). */
  from: number;
  kind: "percentage" | "fixed";
  ratePercent: number | null;
  fixedAmountMinor: number | null;
  minAmountMinor: number | null;
  maxAmountMinor: number | null;
};

export type CommissionTiers = {
  metric: CommissionTierMetric;
  mode: CommissionTierMode;
  period: CommissionTierPeriod;
  tiers: CommissionTier[];
};

export type CommissionRule = {
  id: string;
  name: string;
  description: string | null;
  /** Current version; contracts freeze the version they were generated with. */
  versionId: string;
  version: number;
  basis: CommissionBasis;
  ratePercent: number | null;
  fixedAmountMinor: number | null;
  minAmountMinor: number | null;
  maxAmountMinor: number | null;
  /** Only for `tiered` rules. */
  tiered: CommissionTiers | null;
  currency: CurrencyCode;
  createdAt: string;
  updatedAt: string;
};

export type ContractStatus = "awaiting_company" | "awaiting_partner" | "signed" | "voided";
export type SignerRole = "company" | "partner";

export type ContractArticle = { title: string; paragraphs: string[] };

/** Frozen content of a partner contract; its SHA-256 hash is what parties sign. */
export type ContractContent = {
  title: string;
  generatedAt: string;
  company: {
    name: string;
    legalName: string | null;
    address: string | null;
    registrationNumber: string | null;
    vatNumber: string | null;
  };
  partner: {
    displayName: string;
    kind: "individual" | "company";
    registrationNumber: string | null;
    contactName: string | null;
    email: string | null;
    city: string | null;
  };
  commission: {
    ruleName: string;
    version: number;
    basis: CommissionBasis;
    summary: string;
    payoutSummary: string;
  };
  articles: ContractArticle[];
};

export type ContractSignature = {
  role: SignerRole;
  signerName: string;
  signerEmail: string;
  contentHash: string;
  method: string;
  signedAt: string;
  otpVerifiedAt: string;
};

export type PartnerContract = {
  id: string;
  reference: string;
  status: ContractStatus;
  contentHash: string;
  content: ContractContent;
  createdAt: string;
  companySignedAt: string | null;
  partnerSignedAt: string | null;
  signatures: ContractSignature[];
};

/** A one-time signing code was sent to the signer's e-mail. */
export type SignatureChallenge = {
  emailHint: string;
  expiresAt: string;
  /** Local environment only, when no e-mail could be sent. */
  devCode?: string;
};

export type CommissionStatus =
  | "forecast"
  | "pending"
  | "to_validate"
  | "validated"
  | "payable"
  | "partially_paid"
  | "paid"
  | "cancelled";

/** How a deal's commission was computed (frozen when the deal was signed). */
export type CommissionCalculation = {
  basis: CommissionBasis;
  metric: CommissionTierMetric;
  mode: CommissionTierMode;
  period: CommissionTierPeriod;
  periodStart: string | null;
  dealRank: number;
  cumulativeRevenueMinor: number | null;
  tierIndex: number;
  tierCount: number;
  tier: CommissionTier;
  tierAmountMinor: number;
  /** Retroactive top-up of the deals already signed in the period. */
  catchUpMinor: number;
};

/** Commission of a signed deal, computed automatically from the partner's contract. */
export type DealCommission = {
  amountMinor: number;
  paidAmountMinor: number;
  currency: CurrencyCode;
  status: CommissionStatus;
  baseAmountMinor: number | null;
  calculation: CommissionCalculation | null;
  createdAt: string;
  /** Day the company received its client's payment (the commission is payable from then). */
  clientPaidOn: string | null;
  /** Monthly statement that paid it (absent from lists, null while unpaid). */
  statement?: CommissionStatementRef | null;
};

/** How a company pays its partners' commissions. */
export type CommissionPayoutMode = "off_platform" | "stripe_connect";

export type StatementPaymentMethod = "off_platform" | "stripe";

export type CommissionStatementRef = {
  id: string;
  number: string;
  /** First day of the month the company received its clients' payments. */
  periodMonth: string;
  paidOn: string;
};

/** Commissions still to pay for a partner and a month of client payment. */
export type CommissionDue = {
  partnerId: string;
  partnerName: string;
  periodMonth: string;
  currency: CurrencyCode;
  dealCount: number;
  amountMinor: number;
};

export type CommissionStatementSummary = CommissionStatementRef & {
  currency: CurrencyCode;
  totalMinor: number;
  method: StatementPaymentMethod;
  dealCount: number;
  /** Company side. */
  partnerId?: string;
  partnerName?: string;
  /** Partner side. */
  organizationId?: string;
  organizationName?: string;
};

export type CommissionStatementLine = {
  dealId: string;
  reference: string;
  title: string;
  signedOn: string;
  clientPaidOn: string | null;
  baseAmountMinor: number | null;
  amountMinor: number;
};

/** Receipt proving the company paid the partner's commissions of a month (frozen). */
export type CommissionStatement = CommissionStatementSummary & {
  reference: string | null;
  createdAt: string;
  company: {
    name: string;
    legalName: string | null;
    address: string | null;
    registrationNumber: string | null;
    vatNumber: string | null;
  };
  partner: {
    displayName: string;
    kind: "individual" | "company";
    registrationNumber: string | null;
    vatNumber: string | null;
    address: string | null;
    email: string | null;
  };
  lines: CommissionStatementLine[];
};

/** SEPA mandate a company paying via reffo signs for the monthly commission debits. */
export type CommissionMandate = {
  bankName: string | null;
  bankLast4: string | null;
  createdAt: string;
};

export type CommissionCollectionStatus = "processing" | "succeeded" | "failed";

/** One monthly debit of a company paying via reffo. */
export type CommissionCollection = {
  id: string;
  periodMonth: string;
  currency: CurrencyCode;
  commissionsMinor: number;
  feeMinor: number;
  totalMinor: number;
  status: CommissionCollectionStatus;
  failureReason: string | null;
  partnerCount: number;
  createdAt: string;
  settledAt: string | null;
};

/**
 * reffo service fee added to each monthly debit via reffo (payment fees included,
 * editable by reffo), and the version of the terms the company must accept.
 */
export type CommissionFeeSchedule = {
  termsVersion: string;
  /** Per partner paid in the month, in basis points of the amount paid. */
  partnerRateBps: number;
  /** Per partner paid in the month. */
  partnerMinMinor: number;
  currency: CurrencyCode;
};
