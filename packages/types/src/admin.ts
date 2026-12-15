import type { CurrencyCode } from "./organizations";

export type AdminRole = "super_admin" | "support";
export type AdminAccess = "full" | "read_only" | "suspended";

export type AdminOverview = {
  organizations: {
    total: number;
    full: number;
    readOnly: number;
    suspended: number;
    complimentary: number;
    new30d: number;
  };
  /** Paid Stripe subscriptions, yearly ones spread per month. */
  mrrMinor: number;
  users: { total: number; new30d: number };
  partners: number;
  deals: { total: number; new30d: number; signed30d: number; signedRevenue30dMinor: number };
  collections: {
    commissions30dMinor: number;
    fees30dMinor: number;
    feesTotalMinor: number;
    processing: number;
    failed30d: number;
  };
  /** Organizations created per month, last 12 months (`month`: YYYY-MM). */
  signups: { month: string; count: number }[];
  recentOrganizations: { id: string; name: string; createdAt: string; access: AdminAccess }[];
};

export type AdminOrganizationSummary = {
  id: string;
  name: string;
  slug: string;
  status: "active" | "suspended" | "closed";
  createdAt: string;
  payoutMode: "off_platform" | "stripe_connect" | null;
  access: AdminAccess;
  reason: string;
  subscriptionStatus: string | null;
  ownerEmail: string | null;
  members: number;
  partners: number;
  deals: number;
};

export type AdminOverride = {
  id: string;
  kind: "trial_extension" | "complimentary_license" | "limit_override";
  planId: string | null;
  startsAt: string;
  /** Null for a lifetime license. */
  endsAt: string | null;
  reason: string | null;
  revokedAt: string | null;
  createdByEmail: string | null;
};

export type AdminCollection = {
  id: string;
  organizationId: string;
  organizationName: string;
  periodMonth: string;
  commissionsMinor: number;
  feeMinor: number;
  totalMinor: number;
  currency: CurrencyCode;
  status: "processing" | "succeeded" | "failed";
  failureReason: string | null;
  stripePaymentIntentId: string | null;
  createdAt: string;
  settledAt: string | null;
  partners: number;
};

export type AdminOrganizationDetail = {
  organization: {
    id: string;
    name: string;
    slug: string;
    industry: string | null;
    country: string | null;
    currency: CurrencyCode;
    status: "active" | "suspended" | "closed";
    suspendedAt: string | null;
    suspendedReason: string | null;
    createdAt: string;
    payoutMode: "off_platform" | "stripe_connect" | null;
    collectionDay: number;
    ownerEmail: string | null;
  };
  entitlements: {
    access: AdminAccess;
    reason: string;
    planId: string | null;
    trialEndsAt: string | null;
    freeTier: boolean;
  };
  subscription: {
    status: string;
    planId: string;
    interval: "month" | "year" | null;
    stripeCustomerId: string | null;
    stripeSubscriptionId: string | null;
    currentPeriodEnd: string | null;
    cancelAtPeriodEnd: boolean;
    gracePeriodEndsAt: string | null;
    createdAt: string;
  } | null;
  overrides: AdminOverride[];
  members: {
    userId: string;
    email: string;
    fullName: string | null;
    role: string;
    status: "active" | "suspended";
    createdAt: string;
  }[];
  stats: {
    partners: number;
    deals: number;
    signed: number;
    signedRevenueMinor: number;
    commissionsPaidMinor: number;
  };
  mandate: { bankName: string | null; bankLast4: string | null; createdAt: string } | null;
  collections: Omit<
    AdminCollection,
    "organizationId" | "organizationName" | "currency" | "stripePaymentIntentId" | "partners"
  >[];
  audit: {
    id: string;
    action: string;
    actorType: "user" | "platform_admin" | "system";
    actorEmail: string | null;
    createdAt: string;
    metadata: Record<string, unknown>;
  }[];
};

export type AdminUserSummary = {
  id: string;
  email: string;
  fullName: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  emailConfirmedAt: string | null;
  organizations: number;
  partnerRelationships: number;
  adminRole: AdminRole | null;
};

export type AdminUserDetail = {
  user: {
    id: string;
    email: string;
    fullName: string | null;
    createdAt: string;
    lastSignInAt: string | null;
    emailConfirmedAt: string | null;
    mfaEnabled: boolean;
    adminRole: AdminRole | null;
  };
  organizations: { id: string; name: string; role: string; status: string; createdAt: string }[];
  partnerRelationships: {
    organizationId: string;
    organizationName: string;
    partnerId: string;
    partnerStatus: string;
    revokedAt: string | null;
    createdAt: string;
  }[];
  payoutAccount: {
    stripeAccountId: string;
    payoutsEnabled: boolean;
    transfersActive: boolean;
    detailsSubmitted: boolean;
    syncedAt: string | null;
  } | null;
};

export type AdminSettings = {
  feeSchedule: {
    termsVersion: string;
    partnerRateBps: number;
    partnerMinMinor: number;
    currency: CurrencyCode;
    updatedAt: string;
  };
  featureFlags: { key: string; description: string | null; enabled: boolean; updatedAt: string }[];
  myRole: AdminRole;
};

export type AdminCompanyInvitation = {
  email: string;
  /** False when the account already existed (a password reset link is sent instead). */
  created: boolean;
  emailed: boolean;
  freeDays: number;
  /** Local only, when e-mail is not configured: the link to forward by hand. */
  devLink?: string;
};
