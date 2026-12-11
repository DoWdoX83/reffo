import { z } from "zod";

export const uuidSchema = z.uuid({ message: "Identifiant invalide." });

export const currencySchema = z.enum(["EUR", "CHF"]);
export const localeSchema = z.enum(["fr", "en", "de", "it"]);
export const countrySchema = z
  .string()
  .regex(/^[A-Z]{2}$/, { message: "Code pays ISO 3166-1 alpha-2 attendu." });

/** Trimmed string; empty strings become undefined (useful for optional form fields). */
export const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v === "" ? undefined : v))
    .optional();

/** Server-side pagination, sorting and search shared by every list endpoint. */
export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(25),
  search: z.string().trim().max(120).optional(),
  sort: z
    .string()
    .regex(/^-?[a-z_]+$/, { message: "Tri invalide." })
    .optional(),
});
export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

/** Minor units: safe integer, never a float. */
export const amountMinorSchema = z.number().int().safe().min(0);

export const idempotencyKeySchema = z
  .string()
  .min(8)
  .max(255)
  .regex(/^[A-Za-z0-9._:-]+$/);
