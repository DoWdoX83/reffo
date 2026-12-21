import { z } from "zod";
import { paginationQuerySchema } from "./common";

export const prospectSectorSchema = z.enum(["insurance", "credit"]);
export const prospectVariantSchema = z.enum(["A", "B", "C", "D", "E"]);
const sectorSplitSchema = z.object({
  insurance: z.number().int().min(0).max(500),
  credit: z.number().int().min(0).max(500),
});
const providerSchema = z.object({ enabled: z.boolean(), authorized: z.boolean() });

const hourSchema = z.number().int().min(0).max(24);

export const prospectingSettingsSchema = z
  .object({
    agentEnabled: z.boolean(),
    dryRun: z.boolean(),
    sendingAuthorized: z.boolean(),
    minScore: z.number().int().min(0).max(100),
    dailyEmailLimit: z.number().int().min(0).max(500),
    campaignEmailLimit: z.number().int().min(0).max(5000),
    sectorSplit: sectorSplitSchema,
    workingDays: z.array(z.number().int().min(1).max(7)).min(1).max(7),
    sendStartHour: hourSchema,
    sendEndHour: hourSchema,
    braveDailyLimit: z.number().int().min(0).max(1000),
    braveMonthlyLimit: z.number().int().min(0).max(10_000),
    braveCampaignLimit: z.number().int().min(0).max(10_000),
    groqQualificationModel: z.string().trim().regex(/^[a-z0-9][a-z0-9./_-]{2,80}$/i, {
      message: "Identifiant de modèle invalide.",
    }),
    groqCopyModel: z.string().trim().regex(/^[a-z0-9][a-z0-9./_-]{2,80}$/i, {
      message: "Identifiant de modèle invalide.",
    }),
    groqDailyRequestLimit: z.number().int().min(0).max(14_400),
    groqDailyTokenLimit: z.number().int().min(0).max(5_000_000),
    trialEnabled: z.boolean(),
    trialDays: z.number().int().min(1).max(30),
    pricingInEmail: z.boolean(),
    providers: z.object({
      recherche_entreprises: providerSchema,
      brave: providerSchema,
      orias: providerSchema,
    }),
    /** Clears a suspension set by the agent. */
    clearSuspension: z.boolean().optional(),
  })
  .refine((v) => v.sendEndHour > v.sendStartHour, {
    path: ["sendEndHour"],
    message: "L'heure de fin doit suivre l'heure de début.",
  });
export type ProspectingSettingsInput = z.infer<typeof prospectingSettingsSchema>;

export const prospectingPromptSchema = z.object({
  kind: z.enum(["qualification", "copywriting"]),
  content: z.string().trim().min(50).max(20_000),
});
export type ProspectingPromptInput = z.infer<typeof prospectingPromptSchema>;

export const prospectingPromptResetSchema = z.object({ kind: z.enum(["qualification", "copywriting"]) });

export const prospectingSmtpTestSchema = z.object({ send: z.boolean().default(false) });

const campaignFields = {
  name: z.string().trim().min(2).max(120),
  startsOn: z.iso.date({ message: "Date invalide." }),
  workingDaysCount: z.number().int().min(1).max(60),
  dailyLimit: z.number().int().min(1).max(500),
  totalLimit: z.number().int().min(1).max(5000),
  sectorQuotas: sectorSplitSchema,
  rampUp: z.array(z.number().int().min(0).max(500)).min(1).max(60),
  variants: z.array(prospectVariantSchema).min(1).max(5),
  autoApprove: z.boolean(),
};

export const prospectingCampaignSchema = z.object({
  ...campaignFields,
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/, {
      message: "3 à 50 caractères : minuscules, chiffres et tirets.",
    }),
});
export type ProspectingCampaignInput = z.infer<typeof prospectingCampaignSchema>;

export const prospectingCampaignUpdateSchema = z.object(campaignFields);
export type ProspectingCampaignUpdateInput = z.infer<typeof prospectingCampaignUpdateSchema>;

export const prospectingCampaignTransitionSchema = z.object({
  action: z.enum(["simulate", "activate", "pause", "resume", "stop"]),
  /** Required to activate real sending: the admin confirms every prerequisite. */
  confirm: z.boolean().optional(),
  reason: z.string().trim().max(500).optional(),
});
export type ProspectingCampaignTransitionInput = z.infer<typeof prospectingCampaignTransitionSchema>;

export const outreachEmailUpdateSchema = z.object({
  subject: z.string().trim().min(3).max(200),
  body: z.string().trim().min(50).max(4000),
});
export type OutreachEmailUpdateInput = z.infer<typeof outreachEmailUpdateSchema>;

export const outreachEmailDecisionSchema = z.object({
  decision: z.enum(["approve", "reject", "retry"]),
});

export const prospectReviewSchema = z.object({
  decision: z.enum(["qualify", "reject"]),
  reason: z.string().trim().max(500).optional(),
});

export const prospectingSuppressionSchema = z
  .object({
    email: z.email().max(254).optional(),
    domain: z
      .string()
      .trim()
      .toLowerCase()
      .regex(/^(?=.{3,253}$)([a-z0-9-]+\.)+[a-z]{2,}$/, { message: "Domaine invalide." })
      .optional(),
  })
  .refine((v) => v.email || v.domain, { path: ["email"], message: "Indiquez un e-mail ou un domaine." });

export const prospectsQuerySchema = paginationQuerySchema.extend({
  status: z
    .enum(["discovered", "no_website", "enriched", "qualified", "manual_review", "rejected", "contacted", "excluded"])
    .optional(),
  sector: prospectSectorSchema.optional(),
  sort: z.enum(["score", "status"]).optional(),
});

export const outreachEmailsQuerySchema = paginationQuerySchema.extend({
  status: z
    .enum(["draft", "to_review", "approved", "scheduled", "sending", "sent", "failed", "replied", "unsubscribed", "blocked", "rejected"])
    .optional(),
  campaignId: z.uuid().optional(),
});

export const prospectingRunsQuerySchema = paginationQuerySchema;

/** UTM parameters of outreach links, carried until sign-up (no personal data). */
export const outreachAttributionSchema = z.object({
  campaign: z.string().regex(/^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/),
  variant: prospectVariantSchema.optional(),
  sector: prospectSectorSchema.optional(),
});
export type OutreachAttribution = z.infer<typeof outreachAttributionSchema>;

export const outreachLandingSchema = outreachAttributionSchema.extend({
  variant: prospectVariantSchema,
  sector: prospectSectorSchema,
  human: z.boolean(),
  visit: z.string().regex(/^[A-Za-z0-9_-]{22}$/).optional(),
});
