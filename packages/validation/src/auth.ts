import { z } from "zod";
import { localeSchema } from "./common";

export const emailSchema = z
  .email({ message: "Adresse e-mail invalide." })
  .trim()
  .toLowerCase()
  .max(254);

export const passwordSchema = z
  .string()
  .min(10, { message: "10 caractères minimum." })
  .max(128)
  .regex(/[a-z]/, { message: "Au moins une minuscule." })
  .regex(/[A-Z]/, { message: "Au moins une majuscule." })
  .regex(/\d/, { message: "Au moins un chiffre." });

export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, { message: "Mot de passe requis." }),
});

export const signUpSchema = z.object({
  fullName: z.string().trim().min(2, { message: "Nom requis." }).max(120),
  email: emailSchema,
  password: passwordSchema,
  acceptTerms: z.literal(true, { message: "Vous devez accepter les conditions." }),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    path: ["confirm"],
    message: "Les mots de passe ne correspondent pas.",
  });

export const updateProfileSchema = z
  .object({
    fullName: z.string().trim().min(2).max(120),
    locale: localeSchema,
    timezone: z.string().min(1).max(64),
    marketingConsent: z.boolean(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, { message: "Aucune modification transmise." });
export type UpdateProfileInput = z.input<typeof updateProfileSchema>;
