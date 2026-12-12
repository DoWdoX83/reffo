import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";
import { loadRootEnv } from "@reffo/utils/env-loader";
import { securityHeaders } from "@reffo/utils/security-headers";

// Frontends never receive server secrets: only public config and the API origin.
loadRootEnv({ allow: ["REFFO_ENV", "NEXT_PUBLIC_*", "REFFO_API_URL"] });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: [
    "@reffo/api-client",
    "@reffo/auth",
    "@reffo/design-tokens",
    "@reffo/i18n",
    "@reffo/types",
    "@reffo/ui",
    "@reffo/utils",
    "@reffo/validation",
  ],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders({
          kind: "frontend",
          imgSrc: [supabaseUrl].filter(Boolean),
          // Realtime (notifications) opens a WebSocket to Supabase.
          connectSrc: supabaseUrl ? [supabaseUrl.replace(/^http/, "ws")] : [],
        }),
      },
    ];
  },
};

export default createNextIntlPlugin("./src/i18n/request.ts")(nextConfig);
