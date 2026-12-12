import { z } from "zod";
import { amountMinorSchema, currencySchema, optionalText, uuidSchema } from "./common";

export const COMMISSION_BASES = ["revenue_percentage", "fixed", "tiered"] as const;
export const COMMISSION_TIER_METRICS = ["deal_count", "revenue"] as const;
export const COMMISSION_TIER_MODES = ["progressive", "retroactive"] as const;
export const COMMISSION_TIER_PERIODS = ["year", "quarter", "month", "none"] as const;
export const MAX_COMMISSION_TIERS = 10;
export const COMMISSION_PAYOUT_MODES = ["off_platform", "stripe_connect"] as const;

const rateSchema = z
  .number({ message: "Taux invalide." })
  .gt(0, { message: "Le taux doit être supérieur à 0." })
  .max(100, { message: "Le taux ne peut pas dépasser 100 %." });

const boundsIssue = (
  v: { minAmountMinor?: number; maxAmountMinor?: number },
  ctx: z.RefinementCtx,
) => {
  if (
    v.minAmountMinor !== undefined &&
    v.maxAmountMinor !== undefined &&
    v.minAmountMinor > v.maxAmountMinor
  ) {
    ctx.addIssue({
      code: "custom",
      path: ["maxAmountMinor"],
      message: "Le plafond doit être supérieur au minimum.",
    });
  }
};

export const commissionTierSchema = z
  .object({
    from: z.number({ message: "Seuil invalide." }).int().safe().min(0),
    kind: z.enum(["percentage", "fixed"]),
    ratePercent: rateSchema.optional(),
    fixedAmountMinor: amountMinorSchema.positive({ message: "Montant invalide." }).optional(),
    minAmountMinor: amountMinorSchema.optional(),
    maxAmountMinor: amountMinorSchema.optional(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === "percentage" && v.ratePercent === undefined) {
      ctx.addIssue({ code: "custom", path: ["ratePercent"], message: "Le taux est requis." });
    }
    if (v.kind === "fixed" && v.fixedAmountMinor === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["fixedAmountMinor"],
        message: "Le montant est requis.",
      });
    }
    boundsIssue(v, ctx);
  });

export const commissionTiersSchema = z
  .object({
    metric: z.enum(COMMISSION_TIER_METRICS),
    mode: z.enum(COMMISSION_TIER_MODES),
    period: z.enum(COMMISSION_TIER_PERIODS),
    tiers: z
      .array(commissionTierSchema)
      .min(2, { message: "Ajoutez au moins deux paliers." })
      .max(MAX_COMMISSION_TIERS, { message: `${MAX_COMMISSION_TIERS} paliers maximum.` }),
  })
  .superRefine((v, ctx) => {
    const start = v.metric === "deal_count" ? 1 : 0;
    v.tiers.forEach((tier, index) => {
      if (index === 0 && tier.from !== start) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", 0, "from"],
          message: `Le premier palier commence à ${start}.`,
        });
      }
      const previous = v.tiers[index - 1];
      if (previous && tier.from <= previous.from) {
        ctx.addIssue({
          code: "custom",
          path: ["tiers", index, "from"],
          message: "Chaque palier doit commencer après le précédent.",
        });
      }
    });
  });

export const commissionRuleSchema = z
  .object({
    name: z.string().trim().min(1, { message: "Le nom est requis." }).max(120),
    description: optionalText(500),
    basis: z.enum(COMMISSION_BASES),
    ratePercent: rateSchema.optional(),
    fixedAmountMinor: amountMinorSchema.positive({ message: "Montant invalide." }).optional(),
    minAmountMinor: amountMinorSchema.optional(),
    maxAmountMinor: amountMinorSchema.optional(),
    tiered: commissionTiersSchema.optional(),
  })
  .superRefine((v, ctx) => {
    if (v.basis === "fixed" && v.fixedAmountMinor === undefined) {
      ctx.addIssue({
        code: "custom",
        path: ["fixedAmountMinor"],
        message: "Le montant est requis.",
      });
    }
    if (v.basis === "revenue_percentage" && v.ratePercent === undefined) {
      ctx.addIssue({ code: "custom", path: ["ratePercent"], message: "Le taux est requis." });
    }
    if (v.basis === "tiered" && v.tiered === undefined) {
      ctx.addIssue({ code: "custom", path: ["tiered"], message: "Configurez les paliers." });
    }
    boundsIssue(v, ctx);
  });
export type CommissionRuleInput = z.input<typeof commissionRuleSchema>;

export const createContractSchema = z.object({ commissionRuleId: uuidSchema });

export const signContractSchema = z.object({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, { message: "Le code contient 6 chiffres." }),
  consent: z.literal(true, { message: "Vous devez accepter les termes du contrat." }),
});
export type SignContractInput = z.input<typeof signContractSchema>;

export const collectionDaySchema = z
  .number({ message: "Choisissez un jour de prélèvement." })
  .int()
  .min(1, { message: "Choisissez un jour entre le 1er et le 28." })
  .max(28, { message: "Choisissez un jour entre le 1er et le 28." });

/** Via reffo requires the accepted terms version and the debit day. */
export const commissionPayoutModeSchema = z
  .object({
    mode: z.enum(COMMISSION_PAYOUT_MODES, { message: "Choisissez un mode de paiement." }),
    termsVersion: z.string().min(1).max(40).optional(),
    collectionDay: collectionDaySchema.optional(),
  })
  .refine((v) => v.mode !== "stripe_connect" || v.termsVersion, {
    path: ["termsVersion"],
    message: "Acceptez les modalités du paiement via Reffo.",
  })
  .refine((v) => v.mode !== "stripe_connect" || v.collectionDay, {
    path: ["collectionDay"],
    message: "Choisissez un jour de prélèvement.",
  });

export type CommissionPayoutModeInput = z.infer<typeof commissionPayoutModeSchema>;

export const commissionCollectionDaySchema = z.object({ day: collectionDaySchema });

/** The company received its client's payment for a signed deal. */
export const clientPaymentSchema = z.object({
  paidOn: z.iso.date({ message: "Date invalide." }),
});

/** Off-platform: the company paid a partner's month of commissions itself. */
export const payCommissionStatementSchema = z.object({
  partnerId: uuidSchema,
  periodMonth: z.iso.date().refine((v) => v.endsWith("-01"), { message: "Mois invalide." }),
  currency: currencySchema,
  paidOn: z.iso.date({ message: "Date invalide." }),
  reference: optionalText(140),
});
export type PayCommissionStatementInput = z.infer<typeof payCommissionStatementSchema>;
