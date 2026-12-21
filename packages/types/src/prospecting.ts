export type ProspectSector = "insurance" | "credit";
export type ProspectVariant = "A" | "B" | "C" | "D" | "E";

export type ProspectStatus =
  | "discovered"
  | "no_website"
  | "enriched"
  | "qualified"
  | "manual_review"
  | "rejected"
  | "contacted"
  | "excluded";

export type OutreachEmailStatus =
  | "draft"
  | "to_review"
  | "approved"
  | "scheduled"
  | "sending"
  | "sent"
  | "failed"
  | "replied"
  | "unsubscribed"
  | "blocked"
  | "rejected";

export type CampaignStatus = "draft" | "simulation" | "running" | "paused" | "completed" | "stopped";

export type ProviderKey = "recherche_entreprises" | "brave" | "orias";

export type ProspectingSettings = {
  agentEnabled: boolean;
  dryRun: boolean;
  sendingAuthorized: boolean;
  minScore: number;
  dailyEmailLimit: number;
  campaignEmailLimit: number;
  sectorSplit: Record<ProspectSector, number>;
  timezone: string;
  workingDays: number[];
  sendStartHour: number;
  sendEndHour: number;
  braveDailyLimit: number;
  braveMonthlyLimit: number;
  braveCampaignLimit: number;
  groqQualificationModel: string;
  groqCopyModel: string;
  groqDailyRequestLimit: number;
  groqDailyTokenLimit: number;
  trialEnabled: boolean;
  trialDays: number;
  pricingInEmail: boolean;
  providers: Record<ProviderKey, { enabled: boolean; authorized: boolean }>;
  suspendedReason: string | null;
  suspendedAt: string | null;
  updatedAt: string;
};

/** Hard limits and integrations read from the server environment (never editable). */
export type ProspectingEnvironment = {
  agentEnabled: boolean;
  dryRun: boolean;
  dailyEmailCeiling: number;
  campaignEmailCeiling: number;
  braveDailyCeiling: number;
  braveMonthlyCeiling: number;
  braveCampaignCeiling: number;
  groqConfigured: boolean;
  braveConfigured: boolean;
  smtpConfigured: boolean;
  imapConfigured: boolean;
  posthogConfigured: boolean;
  /** Real e-mails can leave only when this is true. */
  liveSendingPossible: boolean;
  blockers: string[];
};

export type ProspectingPromptVersion = {
  id: string;
  kind: "qualification" | "copywriting";
  version: number;
  content: string;
  isActive: boolean;
  createdAt: string;
};

export type ProspectingSettingsView = {
  settings: ProspectingSettings;
  environment: ProspectingEnvironment;
  prompts: {
    qualification: { builtIn: string; active: ProspectingPromptVersion | null };
    copywriting: { builtIn: string; active: ProspectingPromptVersion | null };
  };
};

export type ProspectingCampaign = {
  id: string;
  slug: string;
  name: string;
  status: CampaignStatus;
  startsOn: string;
  endsOn: string;
  workingDaysCount: number;
  dailyLimit: number;
  totalLimit: number;
  sectorQuotas: Record<ProspectSector, number>;
  rampUp: number[];
  variants: ProspectVariant[];
  autoApprove: boolean;
  sentCount: number;
  activatedAt: string | null;
  completedAt: string | null;
  stopReason: string | null;
  createdAt: string;
};

export type VariantResult = {
  variant: ProspectVariant;
  sector: ProspectSector;
  sent: number;
  visits: number;
  signups: number;
  trials: number;
  subscriptions: number;
  replies: number;
  unsubscribes: number;
};

export type ProspectingCampaignDetail = ProspectingCampaign & {
  counts: Record<OutreachEmailStatus, number>;
  results: VariantResult[];
  /** Fewer than 100 e-mails per variant: comparisons are only indicative. */
  sampleTooSmall: boolean;
};

export type ProspectingApiUsage = {
  provider: string;
  today: { requests: number; tokens: number; limit: number | null };
  month: { requests: number; limit: number | null } | null;
  campaign: { requests: number; limit: number | null } | null;
  blockedUntil: string | null;
  lastError: string | null;
};

export type FunnelVisitor = {
  emailId: string;
  companyId: string;
  companyName: string | null;
  variant: ProspectVariant;
  sector: ProspectSector;
  visitCount: number;
  firstVisitAt: string | null;
  lastVisitAt: string | null;
};

export type FunnelSignup = {
  organizationId: string;
  organizationName: string | null;
  variant: ProspectVariant | null;
  sector: ProspectSector | null;
  signedUpAt: string;
  trialStartedAt: string | null;
};

export type ProspectingOverview = {
  status: "disabled" | "suspended" | "idle" | "simulation" | "running" | "paused" | "outside_hours";
  statusReason: string | null;
  campaign: ProspectingCampaign | null;
  companies: { discovered: number; analyzed: number; qualified: number; manualReview: number };
  emails: {
    sentToday: number;
    sentCampaign: number;
    failed: number;
    replies: number;
    unsubscribes: number;
    toReview: number;
  };
  funnel: { visits: number; signups: number; trials: number; subscriptions: number; mrrMinor: number };
  /** Who is behind the funnel counts (trials are the signups with `trialStartedAt`). */
  funnelDetails: { visitors: FunnelVisitor[]; signups: FunnelSignup[] };
  usage: ProspectingApiUsage[];
  nextRunAt: string | null;
  lastRun: ProspectingJobRun | null;
};

export type ProspectSummary = {
  id: string;
  name: string;
  sector: ProspectSector;
  siren: string;
  websiteUrl: string | null;
  city: string | null;
  score: number | null;
  status: ProspectStatus;
  statusReason: string | null;
  discoveredAt: string;
  lastAction: string | null;
  lastActionAt: string;
};

export type ProspectSource = {
  id: string;
  kind: "registry" | "website" | "search";
  provider: string;
  url: string;
  signal: string | null;
  excerpt: string | null;
  fetchedAt: string;
};

export type ProspectDetail = ProspectSummary & {
  nafCode: string | null;
  sizeBracket: string | null;
  establishments: number | null;
  address: string | null;
  postalCode: string | null;
  scoreBreakdown: Record<string, number> | null;
  scoreJustification: string | null;
  signals: Record<string, unknown> | null;
  personalization: { hook: string; evidenceUrl: string | null; needs: string[] } | null;
  sources: ProspectSource[];
  contacts: { id: string; email: string; kind: "role" | "named"; sourceUrl: string; mxVerified: boolean; domainMatch: boolean }[];
  qualifications: {
    id: string;
    model: string | null;
    score: number;
    decision: "qualified" | "manual_review" | "rejected";
    reasons: string[];
    createdAt: string;
  }[];
  emails: OutreachEmail[];
};

export type OutreachEmail = {
  id: string;
  campaignId: string;
  campaignName: string | null;
  companyId: string;
  companyName: string | null;
  recipient: string | null;
  sector: ProspectSector;
  variant: ProspectVariant;
  subject: string;
  body: string;
  /** Full text as the recipient reads it (link, signature, legal notice, opt-out). */
  preview: string;
  /** Same message in the Reffo HTML layout (detail endpoint only). */
  previewHtml?: string;
  argument: string | null;
  validationErrors: string[];
  status: OutreachEmailStatus;
  failureKind: "definite" | "ambiguous" | null;
  error: string | null;
  sentAt: string | null;
  /** Human visits of the site through this message's link. */
  visitCount: number;
  firstVisitAt: string | null;
  lastVisitAt: string | null;
  createdAt: string;
};

export type ProspectingJobRun = {
  id: string;
  job: string;
  status: "running" | "succeeded" | "failed" | "skipped" | "abandoned";
  startedAt: string;
  finishedAt: string | null;
  summary: Record<string, unknown>;
  error: string | null;
};
