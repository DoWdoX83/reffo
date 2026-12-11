import type { ReffoApp } from "@reffo/types";
import type { CookieOptionsWithName } from "@supabase/ssr";

export type AuthApp = Exclude<ReffoApp, "website">;

const isProduction = process.env.NODE_ENV === "production";

/** In development, well-known local ports stand in for unset URLs; production must configure them. */
function required(name: string, value: string | undefined, devDefault?: string) {
  const resolved = value || (isProduction ? undefined : devDefault);
  if (!resolved) throw new Error(`Missing environment variable ${name}`);
  return resolved;
}

const APP_URLS: Record<ReffoApp, { env: string; port: number }> = {
  website: { env: "NEXT_PUBLIC_WEBSITE_URL", port: 3000 },
  company: { env: "NEXT_PUBLIC_COMPANY_APP_URL", port: 3001 },
  partner: { env: "NEXT_PUBLIC_PARTNER_APP_URL", port: 3002 },
  admin: { env: "NEXT_PUBLIC_ADMIN_APP_URL", port: 3003 },
};

/** Public origin of each frontend (literal accesses so Next can inline them). */
export function appOrigin(app: ReffoApp): string {
  const value = {
    website: process.env.NEXT_PUBLIC_WEBSITE_URL,
    company: process.env.NEXT_PUBLIC_COMPANY_APP_URL,
    partner: process.env.NEXT_PUBLIC_PARTNER_APP_URL,
    admin: process.env.NEXT_PUBLIC_ADMIN_APP_URL,
  }[app];
  const { env, port } = APP_URLS[app];
  return required(env, value, `http://localhost:${port}`).replace(/\/$/, "");
}

export function supabasePublicConfig() {
  return {
    url: required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL),
    publishableKey: required(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
  };
}

export function apiOrigin() {
  return required("REFFO_API_URL", process.env.REFFO_API_URL, "http://localhost:3004").replace(
    /\/$/,
    "",
  );
}

/**
 * Each app has its own session cookie. Browsers do not isolate cookies by port, so a
 * distinct name is what keeps company / partner / admin sessions separate locally;
 * in production the apps also live on different hosts (host-only cookies, no Domain).
 * Sessions are only ever handled server-side, so the cookies are HttpOnly.
 */
export function sessionCookieOptions(app: AuthApp): CookieOptionsWithName {
  return {
    name: `reffo-${app}-auth`,
    path: "/",
    sameSite: "lax",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
  };
}
