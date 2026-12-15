import { z } from "zod";
import { emailSchema } from "./auth";
import { paginationQuerySchema } from "./common";

export const adminOrganizationsQuerySchema = paginationQuerySchema.extend({
  access: z.enum(["full", "read_only", "suspended"]).optional(),
});

export const adminUsersQuerySchema = paginationQuerySchema;

export const adminCollectionsQuerySchema = paginationQuerySchema.extend({
  status: z.enum(["processing", "succeeded", "failed"]).optional(),
});

const reasonSchema = z.string().trim().min(3, { message: "Indiquez un motif." }).max(500);

export const adminOrganizationStatusSchema = z
  .object({
    status: z.enum(["active", "suspended"]),
    reason: z.string().trim().max(500).optional(),
  })
  .refine((v) => v.status === "active" || (v.reason?.length ?? 0) >= 3, {
    path: ["reason"],
    message: "Indiquez un motif.",
  });
export type AdminOrganizationStatusInput = z.infer<typeof adminOrganizationStatusSchema>;

export const adminGrantLicenseSchema = z
  .object({
    /** No end date: the license lasts until revoked. */
    lifetime: z.boolean().default(false),
    endsOn: z.iso.date({ message: "Date invalide." }).optional(),
    reason: reasonSchema,
  })
  .refine((v) => v.lifetime || v.endsOn, { path: ["endsOn"], message: "Date invalide." });
export type AdminGrantLicenseInput = z.infer<typeof adminGrantLicenseSchema>;

export const adminFeeScheduleSchema = z.object({
  partnerRateBps: z.number().int().min(0).max(10_000),
  partnerMinMinor: z.number().int().min(0).max(100_000),
  termsVersion: z.string().trim().min(1).max(40),
});
export type AdminFeeScheduleInput = z.infer<typeof adminFeeScheduleSchema>;

export const adminFeatureFlagSchema = z.object({ enabled: z.boolean() });

export const adminCompanyInvitationSchema = z.object({
  email: emailSchema,
  /** Free days starting when the invited person creates the organization (0 = none). */
  freeDays: z.number().int().min(0).max(365).default(0),
});
export type AdminCompanyInvitationInput = z.infer<typeof adminCompanyInvitationSchema>;

export const adminFreeTierSchema = z.object({
  endsOn: z.iso.date({ message: "Date invalide." }),
  reason: reasonSchema,
});
export type AdminFreeTierInput = z.infer<typeof adminFreeTierSchema>;
