import { z } from "zod";
import { emailSchema } from "./auth";
import { countrySchema, currencySchema } from "./common";

export const INDUSTRIES = [
  "insurance_brokerage",
  "credit_brokerage",
  "real_estate",
  "digital_agency",
  "software_development",
  "recruitment",
  "construction",
  "renovation",
  "automotive",
  "consulting",
  "services",
  "other",
] as const;

export const industrySchema = z.enum(INDUSTRIES);

export const organizationNameSchema = z
  .string()
  .trim()
  .min(2, { message: "Le nom doit contenir au moins 2 caractères." })
  .max(120);

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9](?:[a-z0-9-]{1,46}[a-z0-9])$/, {
    message: "Uniquement des lettres minuscules, chiffres et tirets (3 à 48 caractères).",
  });

export const createOrganizationSchema = z.object({
  name: organizationNameSchema,
  slug: slugSchema.optional(),
  industry: industrySchema.optional(),
  defaultCurrency: currencySchema.default("EUR"),
  country: countrySchema.optional(),
});
export type CreateOrganizationInput = z.input<typeof createOrganizationSchema>;

export const updateOrganizationSchema = z
  .object({
    name: organizationNameSchema,
    industry: industrySchema.nullable(),
    defaultCurrency: currencySchema,
    country: countrySchema.nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Aucune modification transmise." });
export type UpdateOrganizationInput = z.input<typeof updateOrganizationSchema>;

export const inviteMemberSchema = z.object({ email: emailSchema });
export type InviteMemberInput = z.input<typeof inviteMemberSchema>;

export const analyticsQuerySchema = z.object({
  period: z.enum(["30d", "90d", "12m", "ytd", "all"]).default("12m"),
});
