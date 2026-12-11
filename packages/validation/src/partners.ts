import { z } from "zod";
import { countrySchema, optionalText, paginationQuerySchema } from "./common";

export const PARTNER_KINDS = ["individual", "company"] as const;
export const PARTNER_STATUSES = ["draft", "invited", "active", "archived"] as const;

const requiredName = (message: string) => z.string().trim().min(1, { message }).max(80);

const requiredEmail = z
  .string({ message: "L'adresse e-mail est requise." })
  .trim()
  .toLowerCase()
  .min(1, { message: "L'adresse e-mail est requise." })
  .max(254)
  .pipe(z.email({ message: "Adresse e-mail invalide." }));

const optionalPhone = z
  .string()
  .trim()
  .max(32)
  .regex(/^[+0-9 ().-]*$/, { message: "Numéro de téléphone invalide." })
  .transform((v) => (v === "" ? undefined : v))
  .optional();

const contact = {
  email: requiredEmail,
  phone: optionalPhone,
  city: optionalText(80),
  country: countrySchema.optional(),
};

/** A partner is either a person or a company (with an optional contact person). */
export const createPartnerSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("individual"),
    firstName: requiredName("Le prénom est requis."),
    lastName: requiredName("Le nom est requis."),
    ...contact,
  }),
  z.object({
    kind: z.literal("company"),
    companyName: z.string().trim().min(1, { message: "La raison sociale est requise." }).max(160),
    registrationNumber: optionalText(64),
    firstName: optionalText(80),
    lastName: optionalText(80),
    ...contact,
  }),
]);
export type CreatePartnerInput = z.input<typeof createPartnerSchema>;

export const listPartnersQuerySchema = paginationQuerySchema.extend({
  status: z.enum(PARTNER_STATUSES).optional(),
});
export type ListPartnersQuery = z.infer<typeof listPartnersQuerySchema>;
