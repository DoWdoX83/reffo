import "server-only";
import { z } from "zod";

const csv = z
  .string()
  .optional()
  .transform((v) =>
    (v ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  );

const blankAsUndefined = <S extends z.ZodType>(inner: S) =>
  z.preprocess((v) => (v === "" ? undefined : v), inner.optional());

const schema = z.object({
  REFFO_ENV: z.enum(["local", "preview", "staging", "production"]).default("local"),
  NEXT_PUBLIC_SUPABASE_URL: z.url(),
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(20),
  SUPABASE_SECRET_KEY: z.string().min(20),
  NEXT_PUBLIC_WEBSITE_URL: z.url().default("http://localhost:3000"),
  NEXT_PUBLIC_COMPANY_APP_URL: z.url().default("http://localhost:3001"),
  NEXT_PUBLIC_PARTNER_APP_URL: z.url().default("http://localhost:3002"),
  NEXT_PUBLIC_ADMIN_APP_URL: z.url().default("http://localhost:3003"),
  API_CORS_ORIGINS: csv,
  CRON_SECRET: z.string().min(24).optional(),
  // Optional: billing endpoints answer 503 until Stripe is configured.
  STRIPE_SECRET_KEY: blankAsUndefined(z.string().regex(/^(sk|rk)_(test|live)_/)),
  STRIPE_WEBHOOK_SECRET: blankAsUndefined(z.string().startsWith("whsec_")),
  // Optional: Connect endpoint (events of partners' connected accounts).
  STRIPE_CONNECT_WEBHOOK_SECRET: blankAsUndefined(z.string().startsWith("whsec_")),
  // Optional: transactional e-mails over SMTP (OVH mailbox). Locally, codes are returned instead.
  SMTP_HOST: blankAsUndefined(z.string().min(3)),
  SMTP_PORT: z.coerce.number().int().positive().default(465),
  SMTP_USER: blankAsUndefined(z.string().min(3)),
  SMTP_PASSWORD: blankAsUndefined(z.string().min(1)),
  EMAIL_FROM: blankAsUndefined(z.string().min(3)),
  // Optional: AES-256 key (base64, 32 bytes) encrypting CRM bearer tokens. CRM tokens can't be
  // saved until it is set. Rotating it invalidates the stored tokens.
  INTEGRATIONS_ENCRYPTION_KEY: blankAsUndefined(
    z
      .string()
      .refine((v) => Buffer.from(v, "base64").length === 32, "32 bytes encoded in base64 expected"),
  ),
  RATE_LIMIT_DISABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

export type ApiEnv = z.infer<typeof schema> & { corsOrigins: string[] };

let cached: ApiEnv | undefined;

/** Validated server configuration. Throws at first use if a required variable is missing. */
export function env(): ApiEnv {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const missing = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid API environment configuration: ${missing}`);
  }
  const value = parsed.data;
  if (value.REFFO_ENV !== "local") {
    const unset = [
      "NEXT_PUBLIC_WEBSITE_URL",
      "NEXT_PUBLIC_COMPANY_APP_URL",
      "NEXT_PUBLIC_PARTNER_APP_URL",
      "NEXT_PUBLIC_ADMIN_APP_URL",
    ].filter((name) => !process.env[name]);
    if (unset.length) throw new Error(`Invalid API environment configuration: ${unset.join(", ")}`);
  }
  const corsOrigins = value.API_CORS_ORIGINS.length
    ? value.API_CORS_ORIGINS
    : [
        value.NEXT_PUBLIC_WEBSITE_URL,
        value.NEXT_PUBLIC_COMPANY_APP_URL,
        value.NEXT_PUBLIC_PARTNER_APP_URL,
        value.NEXT_PUBLIC_ADMIN_APP_URL,
      ].map((u) => new URL(u).origin);
  cached = { ...value, corsOrigins };
  return cached;
}

export function databaseConfig() {
  const e = env();
  return {
    url: e.NEXT_PUBLIC_SUPABASE_URL,
    publishableKey: e.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    secretKey: e.SUPABASE_SECRET_KEY,
  };
}
