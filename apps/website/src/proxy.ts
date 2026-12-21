import { type NextFetchEvent, type NextRequest, NextResponse } from "next/server";

const SLUG = /^[a-z0-9][a-z0-9-]{1,48}[a-z0-9]$/;
const BOT = /bot|crawl|spider|slurp|preview|scan|fetch|monitor|headless|curl|wget|python|java\/|go-http|axios|node-fetch|lighthouse|proofpoint|mimecast|barracuda|safelinks|outlook-ios-linkpreview/i;

const VISIT = /^[A-Za-z0-9_-]{22}$/;

/**
 * Outreach landing counter: a beacon to the API with campaign, variant, sector and the
 * message's opaque visit token (no cookie, no visitor data). Link scanners and prefetches
 * are not counted as human visits. The token is then removed from the address so it never
 * reaches the browser history, analytics or shared links.
 */
export function proxy(request: NextRequest, event: NextFetchEvent) {
  const params = request.nextUrl.searchParams;
  const api = process.env.REFFO_API_URL;
  const rid = params.get("rid");
  if (api && params.get("utm_source") === "reffo_outreach") {
    const campaign = params.get("utm_campaign") ?? "";
    const variant = params.get("utm_content") ?? "";
    const sector = params.get("utm_term") ?? "";
    const visit = rid && VISIT.test(rid) ? rid : undefined;
    const prefetch = request.headers.has("next-router-prefetch") || request.headers.get("purpose") === "prefetch";
    if (SLUG.test(campaign) && ["A", "B", "C", "D", "E"].includes(variant) && ["insurance", "credit"].includes(sector) && !prefetch) {
      const human =
        !BOT.test(request.headers.get("user-agent") ?? "") &&
        request.headers.get("sec-fetch-mode") === "navigate" &&
        request.headers.get("sec-fetch-dest") === "document";
      event.waitUntil(
        fetch(new URL("/v1/prospecting/landing", api), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ campaign, variant, sector, human, visit }),
          signal: AbortSignal.timeout(2_000),
        }).catch(() => undefined),
      );
    }
  }
  if (rid !== null) {
    const clean = request.nextUrl.clone();
    clean.searchParams.delete("rid");
    return NextResponse.redirect(clean, 302);
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    {
      source: "/((?!_next/|api/|.*\\..*).*)",
      has: [{ type: "query", key: "utm_source", value: "reffo_outreach" }],
    },
  ],
};
