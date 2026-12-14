import { z } from "zod";
import { amountMinorSchema, optionalText, uuidSchema } from "./common";

const optionalEmail = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .transform((v) => (v === "" ? undefined : v))
  .pipe(z.email({ message: "Adresse e-mail invalide." }).optional())
  .optional();

const optionalPhone = z
  .string()
  .trim()
  .max(32)
  .regex(/^[+0-9 ().-]*$/, { message: "Numéro de téléphone invalide." })
  .transform((v) => (v === "" ? undefined : v))
  .optional();

/** A deal (recommendation) submitted by a partner to one of their companies. */
export const submitPartnerDealSchema = z.object({
  partnerId: uuidSchema,
  title: z.string().trim().min(1, { message: "Décrivez le besoin en quelques mots." }).max(160),
  prospectName: z.string().trim().min(1, { message: "Le nom du prospect est requis." }).max(160),
  prospectCompany: optionalText(160),
  prospectEmail: optionalEmail,
  prospectPhone: optionalPhone,
  description: optionalText(5000),
  dealTypeId: uuidSchema.optional(),
  estimatedAmountMinor: amountMinorSchema.optional(),
  prospectConsent: z.literal(true, {
    message: "Vous devez confirmer l'accord du prospect.",
  }),
});
export type SubmitPartnerDealInput = z.input<typeof submitPartnerDealSchema>;

/** Contact details of the prospect. Every field is sent: empty optional fields are cleared. */
export const updateDealProspectSchema = z.object({
  prospectName: submitPartnerDealSchema.shape.prospectName,
  prospectCompany: optionalText(160),
  prospectEmail: optionalEmail,
  prospectPhone: optionalPhone,
});
export type UpdateDealProspectInput = z.input<typeof updateDealProspectSchema>;

export const updateDealStageSchema = z.object({
  stageId: uuidSchema,
  /** Signed amount (excl. tax), asked when the deal moves to a signed stage. */
  finalAmountMinor: amountMinorSchema.optional(),
});
export type UpdateDealStageInput = z.infer<typeof updateDealStageSchema>;
