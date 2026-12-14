import "server-only";
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { env } from "@/config/env";

export type WebhookResult = {
  ok: boolean;
  httpStatus: number | null;
  error: string | null;
  durationMs: number;
  responseExcerpt: string | null;
};

const TIMEOUT_MS = 10_000;
const EXCERPT_CHARS = 1000;

function isPrivateV4(ip: string) {
  const [a = 0, b = 0] = ip.split(".").map(Number);
  return (
    a === 0 ||
    a === 10 ||
    a === 127 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) ||
    (a === 198 && (b === 18 || b === 19)) ||
    a >= 224
  );
}

function isPrivateIp(ip: string) {
  if (isIP(ip) === 4) return isPrivateV4(ip);
  const v6 = ip.toLowerCase();
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(v6);
  if (mapped?.[1]) return isPrivateV4(mapped[1]);
  return (
    v6 === "::" ||
    v6 === "::1" ||
    v6.startsWith("fc") ||
    v6.startsWith("fd") ||
    v6.startsWith("fe8") ||
    v6.startsWith("fe9") ||
    v6.startsWith("fea") ||
    v6.startsWith("feb") ||
    v6.startsWith("ff")
  );
}

/**
 * Rejects URLs the API must never call (SSRF): non-https outside local development, and hosts
 * resolving to loopback, private, link-local or metadata addresses.
 */
export async function assertPublicUrl(raw: string): Promise<string | null> {
  const local = env().REFFO_ENV === "local";
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return "URL invalide.";
  }
  if (url.username || url.password) return "L'URL ne doit pas contenir d'identifiants.";
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) {
    return "L'URL doit commencer par https://.";
  }
  if (local) return null;
  const host = url.hostname.replace(/^\[|\]$/g, "");
  try {
    const addresses = isIP(host) ? [{ address: host }] : await lookup(host, { all: true });
    if (addresses.length === 0 || addresses.some((a) => isPrivateIp(a.address))) {
      return "Cette adresse n'est pas joignable depuis Internet.";
    }
  } catch {
    return "Nom de domaine introuvable.";
  }
  return null;
}

/** POSTs JSON to a third-party endpoint. Never throws; redirects are not followed. */
export async function postWebhook(
  url: string,
  body: unknown,
  headers: Record<string, string>,
): Promise<WebhookResult> {
  const started = Date.now();
  const refused = await assertPublicUrl(url);
  if (refused) {
    return { ok: false, httpStatus: null, error: refused, durationMs: 0, responseExcerpt: null };
  }
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json, text/plain, */*",
        "User-Agent": "Reffo-Webhook/1.0 (+https://reffo.fr)",
        ...headers,
      },
      body: JSON.stringify(body),
      redirect: "manual",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const text = (await response.text().catch(() => "")).slice(0, EXCERPT_CHARS);
    const redirected = response.status >= 300 && response.status < 400;
    return {
      ok: response.ok,
      httpStatus: response.status,
      error: response.ok
        ? null
        : redirected
          ? "Le CRM a répondu par une redirection : utilisez l'URL finale."
          : `Le CRM a répondu ${response.status}.`,
      durationMs: Date.now() - started,
      responseExcerpt: text || null,
    };
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return {
      ok: false,
      httpStatus: null,
      error: timedOut
        ? `Aucune réponse du CRM après ${TIMEOUT_MS / 1000} secondes.`
        : "Impossible de joindre le CRM.",
      durationMs: Date.now() - started,
      responseExcerpt: null,
    };
  }
}
