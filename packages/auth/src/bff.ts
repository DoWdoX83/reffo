import "server-only";
import { apiOrigin, appOrigin, type AuthApp } from "./config";
import { getAccessToken } from "./server";

const SAFE_METHODS = new Set(["GET", "HEAD"]);
const MAX_BODY_BYTES = 10 * 1024 * 1024;
const FORWARDED_REQUEST_HEADERS = ["accept", "content-type", "idempotency-key", "x-request-id"];
const DROPPED_RESPONSE_HEADERS = new Set([
  "set-cookie",
  "content-encoding",
  "content-length",
  "transfer-encoding",
  "connection",
  "access-control-allow-origin",
  "access-control-allow-credentials",
]);

function error(status: number, code: string, message: string) {
  return Response.json(
    { error: { code, message, details: [], requestId: crypto.randomUUID() } },
    { status, headers: { "Cache-Control": "private, no-store" } },
  );
}

export type BffOptions = {
  app: AuthApp;
  /** Allowed API paths (relative to /v1), e.g. /^me$/, /^organizations(\/|$)/. */
  allow: RegExp[];
};

/**
 * Backend-for-frontend: the browser calls `/bff/v1/...` on its own origin with its
 * HttpOnly session cookie; this handler verifies the session and forwards the call
 * to the API with a Bearer token. The API never sees cookies.
 *
 * CSRF: unsafe methods require an exact `Origin` match, `Sec-Fetch-Site: same-origin`
 * when the browser sends it, and a custom header (which forces a CORS preflight that
 * this origin never grants).
 */
export function createBffHandler({ app, allow }: BffOptions) {
  return async function handler(request: Request, ctx: { params: Promise<{ path?: string[] }> }) {
    const { path = [] } = await ctx.params;
    const segments = path[0] === "v1" ? path.slice(1) : path;
    if (segments.some((s) => s === ".." || s === "." || s === ""))
      return error(404, "NOT_FOUND", "Ressource introuvable.");
    const apiPath = segments.map(encodeURIComponent).join("/");
    if (!allow.some((rule) => rule.test(apiPath)))
      return error(404, "NOT_FOUND", "Ressource introuvable.");

    if (!SAFE_METHODS.has(request.method)) {
      const origin = request.headers.get("origin");
      const fetchSite = request.headers.get("sec-fetch-site");
      if (
        origin !== appOrigin(app) ||
        (fetchSite && fetchSite !== "same-origin") ||
        request.headers.get("x-reffo-bff") !== "1"
      ) {
        return error(403, "FORBIDDEN", "Requête refusée.");
      }
      const length = Number(request.headers.get("content-length") ?? 0);
      if (length > MAX_BODY_BYTES)
        return error(413, "PAYLOAD_TOO_LARGE", "Requête trop volumineuse.");
    }

    const token = await getAccessToken(app);
    if (!token) return error(401, "UNAUTHENTICATED", "Authentification requise.");

    const headers = new Headers({ Authorization: `Bearer ${token}` });
    for (const name of FORWARDED_REQUEST_HEADERS) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }

    const search = new URL(request.url).search;
    let upstream: Response;
    try {
      upstream = await fetch(`${apiOrigin()}/v1/${apiPath}${search}`, {
        method: request.method,
        headers,
        body: SAFE_METHODS.has(request.method) ? undefined : await request.arrayBuffer(),
        redirect: "manual",
        cache: "no-store",
      });
    } catch {
      return error(503, "SERVICE_UNAVAILABLE", "Service temporairement indisponible.");
    }

    const responseHeaders = new Headers();
    upstream.headers.forEach((value, key) => {
      if (!DROPPED_RESPONSE_HEADERS.has(key.toLowerCase())) responseHeaders.set(key, value);
    });
    responseHeaders.set("Cache-Control", "private, no-store");
    return new Response(upstream.body, { status: upstream.status, headers: responseHeaders });
  };
}
