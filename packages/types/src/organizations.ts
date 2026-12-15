import type { MemberRole, Permission } from "./auth";
import type { CommissionPayoutMode } from "./commissions";

export type CurrencyCode = "EUR" | "CHF";
export type LocaleCode = "fr" | "en" | "de" | "it";

export type AccessMode = "full" | "read_only" | "suspended";

export type Entitlements = {
  access: AccessMode;
  reason: string;
  planId: string | null;
  features: string[];
  maxActivePartners: number | null;
  maxInternalMembers: number | null;
  trialEndsAt: string | null;
  /** Free period granted by reffo, before any Stripe subscription. */
  freeTier: boolean;
  /** Complimentary license granted by reffo, while one is in force; `endsAt` is null for life. */
  license: { endsAt: string | null } | null;
};

export type OrganizationSummary = {
  id: string;
  name: string;
  slug: string;
  status: "active" | "suspended" | "closed";
  role: MemberRole;
};

export type OrganizationDetail = {
  id: string;
  name: string;
  slug: string;
  industry: string | null;
  defaultCurrency: CurrencyCode;
  /** Null until the company chose how it pays its partners. */
  commissionPayoutMode: CommissionPayoutMode | null;
  /** Day of the month (1–28) of the commission debit, when paying via reffo. */
  commissionCollectionDay: number;
  /** Day chosen for a future month (`from`: YYYY-MM-01); the current month keeps the day in force. */
  commissionCollectionDayNext: { day: number; from: string } | null;
  country: string | null;
  status: "active" | "suspended" | "closed";
  onboardingCompletedAt: string | null;
  createdAt: string;
  role: MemberRole;
  permissions: Permission[];
  entitlements: Entitlements;
  stats: OrganizationStats;
  /** null when the caller lacks billing.read. */
  billing: OrganizationBilling | null;
};

export type OrganizationBilling = {
  status: string;
  amountMinor: number;
  currency: CurrencyCode;
  /** Next charge date: the Stripe period end, or a monthly anniversary before Stripe is connected. */
  nextPaymentAt: string | null;
  /** True while no Stripe subscription backs the organization (date is indicative). */
  simulated: boolean;
  cancelAtPeriodEnd: boolean;
  /** Billing interval of the Stripe subscription; null before Stripe. */
  interval: BillingInterval | null;
  /** Prices customers can subscribe to, excluding VAT. */
  offers: BillingOffer[];
};

export type StageCategory = "new" | "in_progress" | "won" | "completed" | "lost";

export type DashboardDeal = {
  id: string;
  reference: string;
  title: string;
  dealType: string | null;
  partnerName: string;
  stageName: string;
  stageCategory: StageCategory;
  /** Null when there is no commission yet or the caller cannot read commissions. */
  commissionMinor: number | null;
  currency: CurrencyCode;
  createdAt: string;
};

/** Company home page figures. Blocks are null when the caller's role cannot read them. */
export type OrganizationDashboard = {
  activePartners: number;
  deals: {
    inProgress: number;
    revenueYtdMinor: number;
    /** Same period last year, to compute a trend. */
    revenuePrevYtdMinor: number;
    recent: DashboardDeal[];
  } | null;
  commissions: {
    toPayMinor: number;
    ytd: { paidMinor: number; toPayMinor: number; pendingMinor: number };
  } | null;
};

export type BillingInterval = "month" | "year";

export type BillingOffer = { interval: BillingInterval; amountMinor: number };

export type BillingInvoiceStatus = "open" | "paid" | "uncollectible" | "void";

export type BillingInvoice = {
  id: string;
  number: string | null;
  status: BillingInvoiceStatus;
  /** Amount including VAT. */
  totalMinor: number;
  currency: CurrencyCode;
  createdAt: string;
  periodStart: string | null;
  periodEnd: string | null;
  /** Stripe-hosted invoice page and PDF; null for sample data. */
  hostedUrl: string | null;
  pdfUrl: string | null;
};

export type BillingHistory = {
  /** Start of the current Stripe subscription; null before the first subscription. */
  subscribedSince: string | null;
  invoices: BillingInvoice[];
};

/** A hosted page (Stripe Checkout or customer portal) to send the browser to. */
export type BillingRedirect = { url: string };

export type OrganizationStats = {
  internalMembers: number;
  activePartners: number;
};

export type OrganizationMember = {
  id: string;
  fullName: string | null;
  email: string;
  role: MemberRole;
  joinedAt: string;
  isCurrentUser: boolean;
};

export type MemberInvitation = {
  id: string;
  email: string;
  role: MemberRole;
  expiresAt: string;
  createdAt: string;
};

export type OrganizationTeam = {
  members: OrganizationMember[];
  /** Pending, unexpired invitations; empty without invitations.manage. */
  invitations: MemberInvitation[];
};

/** `devUrl`: the invitation link, when the e-mail was not sent (outside production). */
export type MemberInvitationSent = {
  email: string;
  expiresAt: string;
  emailed: boolean;
  devUrl?: string;
};

export type PartnerKind = "individual" | "company";
export type PartnerStatus = "draft" | "invited" | "active" | "archived";

export type PartnerSummary = {
  id: string;
  kind: PartnerKind;
  displayName: string;
  companyName: string | null;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  city: string | null;
  status: PartnerStatus;
  /** True once the partner has a reffo account linked to this relationship. */
  hasAccount: boolean;
  createdAt: string;
};

export type PartnerDetail = PartnerSummary & {
  registrationNumber: string | null;
  country: string | null;
  partnershipStartedOn: string | null;
  /** Deals brought by this partner, archived ones included (a partner with deals cannot be deleted). */
  dealCount: number;
};

export type PartnerRelationship = {
  partnerId: string;
  partnerDisplayName: string;
  organizationId: string;
  organizationName: string;
  brandColor: string | null;
  logoPath: string | null;
  /** How this company pays its partners (null until it chose). */
  commissionPayoutMode: CommissionPayoutMode | null;
};

export type Me = {
  id: string;
  email: string;
  fullName: string | null;
  locale: LocaleCode;
  timezone: string;
  emailVerified: boolean;
  mfaLevel: "aal1" | "aal2";
  isPlatformAdmin: boolean;
  organizations: OrganizationSummary[];
  partnerRelationships: PartnerRelationship[];
};

export const ANALYTICS_PERIODS = ["30d", "90d", "12m", "ytd", "all"] as const;
export type AnalyticsPeriod = (typeof ANALYTICS_PERIODS)[number];

/**
 * Company analytics over a period. `*Prev` values cover the previous period of the same
 * length (null for `all`). Commission values are null without `commissions.read`.
 */
export type OrganizationAnalytics = {
  period: { from: string | null; previousFrom: string | null };
  received: number;
  receivedPrev: number | null;
  signed: number;
  signedPrev: number | null;
  lost: number;
  clientPaid: number;
  revenueMinor: number;
  revenuePrevMinor: number | null;
  avgDaysToSign: number | null;
  /** Deals currently open (whatever the period). */
  openCount: number;
  openValueMinor: number;
  /** Partners who sent at least one deal in the period. */
  activePartners: number;
  /** Deals received in the period and how far they went. */
  funnel: { received: number; inProgress: number; signed: number; clientPaid: number };
  /** Last 12 months, oldest first (`month`: YYYY-MM). */
  monthly: { month: string; received: number; signed: number; revenueMinor: number }[];
  partners: {
    id: string;
    name: string;
    received: number;
    signed: number;
    revenueMinor: number;
    commissionMinor: number | null;
  }[];
  commissions: { totalMinor: number; prevMinor: number | null; paidMinor: number } | null;
};
