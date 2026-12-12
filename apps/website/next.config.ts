import type { NextConfig } from "next";
import { loadRootEnv } from "@reffo/utils/env-loader";
import { securityHeaders } from "@reffo/utils/security-headers";

// The marketing site is fully static: public URLs only, no secrets, no API.
loadRootEnv({ allow: ["REFFO_ENV", "NEXT_PUBLIC_*"] });

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  transpilePackages: ["@reffo/design-tokens", "@reffo/ui", "@reffo/utils"],
  env: { REFFO_ENV: process.env.REFFO_ENV ?? "local" },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders({ kind: "frontend" }) }];
  },
  async redirects() {
    return [
      { source: "/features", destination: "/fonctionnalites", permanent: true },
      { source: "/pricing", destination: "/tarifs", permanent: true },
      { source: "/prix", destination: "/tarifs", permanent: true },
    ];
  },
};

export default nextConfig;
