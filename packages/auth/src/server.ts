import "server-only";
import { createApiClient } from "@reffo/api-client";
import { createServerClient } from "@supabase/ssr";
import { cookies, headers } from "next/headers";
import { cache } from "react";
import { apiOrigin, sessionCookieOptions, supabasePublicConfig, type AuthApp } from "./config";

export { appOrigin, apiOrigin, type AuthApp } from "./config";

/**
 * Supabase client bound to the app's session cookies. Server Components cannot write
 * cookies, so refreshed tokens are persisted by the proxy / Server Actions / Route
 * Handlers; writes from a Server Component are safely ignored.
 */
export async function createSupabaseServerClient(app: AuthApp) {
  const store = await cookies();
  const { url, publishableKey } = supabasePublicConfig();
  return createServerClient(url, publishableKey, {
    cookieOptions: sessionCookieOptions(app),
    cookies: {
      getAll: () => store.getAll(),
      setAll: (toSet) => {
        try {
          for (const { name, value, options } of toSet) store.set(name, value, options);
        } catch {
          // Called from a Server Component: the proxy refreshes the session instead.
        }
      },
    },
  });
}

export type SessionUser = {
  id: string;
  email: string | null;
  aal: "aal1" | "aal2";
};

/**
 * Verified identity of the current request (signature checked through Supabase
 * `getClaims`), memoized per request. Never trusts user-editable metadata.
 */
export const getSessionUser = cache(async (app: AuthApp): Promise<SessionUser | null> => {
  const supabase = await createSupabaseServerClient(app);
  const { data, error } = await supabase.auth
    .getClaims()
    .catch(() => ({ data: null, error: true }));
  if (error || !data?.claims || typeof data.claims.sub !== "string") return null;
  return {
    id: data.claims.sub,
    email: typeof data.claims.email === "string" ? data.claims.email : null,
    aal: data.claims.aal === "aal2" ? "aal2" : "aal1",
  };
});

/** Access token of the verified session, for server-to-API calls. */
export async function getAccessToken(app: AuthApp): Promise<string | null> {
  const user = await getSessionUser(app);
  if (!user) return null;
  const supabase = await createSupabaseServerClient(app);
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** API client for Server Components / Server Actions, authenticated as the user. */
export async function serverApi(app: AuthApp) {
  const requestId = (await headers()).get("x-request-id") ?? crypto.randomUUID();
  return createApiClient({
    baseUrl: apiOrigin(),
    getAccessToken: () => getAccessToken(app),
    requestId,
  });
}
