import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { sessionCookieOptions, supabasePublicConfig, type AuthApp } from "./config";
import { safeNextPath } from "./redirect";

export type ProxyOptions = {
  app: AuthApp;
  /** Paths reachable without a session (prefix match). */
  publicPaths: string[];
  signInPath?: string;
  /** Paths where signed-in users are sent away (e.g. sign-in page). */
  guestOnlyPaths?: string[];
  signedInHome?: string;
};

function matches(pathname: string, prefixes: string[]) {
  return prefixes.some((p) => pathname === p || pathname.startsWith(p.endsWith("/") ? p : `${p}/`));
}

/**
 * Next.js proxy helper: refreshes the Supabase session (persisting rotated cookies)
 * and performs coarse routing. Authorization itself is always decided by the API.
 */
export async function authProxy(request: NextRequest, options: ProxyOptions) {
  const requestId = request.headers.get("x-request-id") ?? crypto.randomUUID();
  const forwarded = new Headers(request.headers);
  forwarded.set("x-request-id", requestId);

  let response = NextResponse.next({ request: { headers: forwarded } });
  const { url, publishableKey } = supabasePublicConfig();
  const supabase = createServerClient(url, publishableKey, {
    cookieOptions: sessionCookieOptions(options.app),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (toSet, headers) => {
        for (const { name, value } of toSet) request.cookies.set(name, value);
        response = NextResponse.next({ request: { headers: forwarded } });
        for (const { name, value, options: o } of toSet) response.cookies.set(name, value, o);
        for (const [k, v] of Object.entries(headers ?? {})) response.headers.set(k, v);
      },
    },
  });

  const { data } = await supabase.auth.getClaims().catch(() => ({ data: null }));
  const signedIn = Boolean(data?.claims?.sub);
  const { pathname, search } = request.nextUrl;
  const signInPath = options.signInPath ?? "/sign-in";

  const redirect = (to: string) => {
    const target = NextResponse.redirect(new URL(to, request.url));
    for (const cookie of response.cookies.getAll()) target.cookies.set(cookie);
    return target;
  };

  if (!signedIn && !matches(pathname, options.publicPaths)) {
    return redirect(
      `${signInPath}?next=${encodeURIComponent(safeNextPath(`${pathname}${search}`))}`,
    );
  }
  if (signedIn && options.guestOnlyPaths && matches(pathname, options.guestOnlyPaths)) {
    return redirect(
      safeNextPath(request.nextUrl.searchParams.get("next"), options.signedInHome ?? "/"),
    );
  }

  response.headers.set("x-request-id", requestId);
  return response;
}
