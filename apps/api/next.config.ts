import type { NextConfig } from "next";
import { loadRootEnv } from "@reffo/utils/env-loader";
import { securityHeaders } from "@reffo/utils/security-headers";

// The API is the only app allowed to receive the Supabase secret key.
loadRootEnv({
  allow: [
    "REFFO_ENV",
    "NEXT_PUBLIC_*",
    "SUPABASE_SECRET_KEY",
    "API_CORS_ORIGINS",
    "CRON_SECRET",
    "RATE_LIMIT_DISABLED",
    "STRIPE_SECRET_KEY",
    "STRIPE_WEBHOOK_SECRET",
    "STRIPE_CONNECT_WEBHOOK_SECRET",
    "SMTP_HOST",
    "SMTP_PORT",
    "SMTP_USER",
    "SMTP_PASSWORD",
    "EMAIL_FROM",
    "INTEGRATIONS_ENCRYPTION_KEY",
  ],
});

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@reffo/database", "@reffo/types", "@reffo/utils", "@reffo/validation"],
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders({ kind: "api" }) }];
  },
};

export default nextConfig;
