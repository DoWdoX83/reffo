import "server-only";
import { Resolver, lookup as dnsLookup } from "node:dns/promises";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import zlib from "node:zlib";

export const USER_AGENT = "ReffoBot/1.0 (+https://reffo.fr; contact@reffo.fr)";
const MAX_BYTES = 600_000;
const TIMEOUT_MS = 8_000;
const MAX_REDIRECTS = 3;

const blocked = new BlockList();
for (const [net, prefix] of [
  ["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16],
  ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16],
  ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4],
] as const) {
  blocked.addSubnet(net, prefix, "ipv4");
}
for (const [net, prefix] of [
  ["::", 128], ["::1", 128], ["fc00::", 7], ["fe80::", 10], ["ff00::", 8], ["64:ff9b::", 96],
  ["2001:db8::", 32], ["100::", 64], ["2002::", 16],
] as const) {
  blocked.addSubnet(net, prefix, "ipv6");
}

/** True for loopback, private, link-local, multicast and reserved addresses. */
export function isBlockedAddress(address: string) {
  const family = isIP(address);
  if (family === 0) return true;
  if (family === 6) {
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
    if (mapped?.[1]) return blocked.check(mapped[1], "ipv4");
    return blocked.check(address, "ipv6");
  }
  return blocked.check(address, "ipv4");
}

export class FetchBlockedError extends Error {}

/** Validates a URL before any request: public http(s) host on a standard port only. */
export function assertPublicUrl(raw: string | URL): URL {
  const url = typeof raw === "string" ? new URL(raw) : raw;
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new FetchBlockedError("protocol");
  }
  if (url.username || url.password) throw new FetchBlockedError("credentials");
  if (url.port && url.port !== "80" && url.port !== "443") throw new FetchBlockedError("port");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    !host.includes(".")
  ) {
    throw new FetchBlockedError("host");
  }
  if (isIP(host) && isBlockedAddress(host)) throw new FetchBlockedError("address");
  return url;
}

/** DNS lookup that refuses private targets at connection time (DNS rebinding included). */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { all: true })
    .then((addresses) => {
      const allowed = addresses.filter((a) => !isBlockedAddress(a.address));
      if (allowed.length === 0 || allowed.length !== addresses.length) {
        callback(new FetchBlockedError("address"), "", 4);
        return;
      }
      if ((options as { all?: boolean }).all) {
        (callback as unknown as (e: null, a: typeof allowed) => void)(null, allowed);
        return;
      }
      const first = allowed[0]!;
      callback(null, first.address, first.family);
    })
    .catch((error: Error) => callback(error as NodeJS.ErrnoException, "", 4));
};

export type FetchedPage = { url: string; status: number; contentType: string; body: string };

function requestOnce(url: URL, accept: string): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: string }> {
  return new Promise((rawResolve, rawReject) => {
    // `timeout` below only fires on an idle socket: a slow drip or a body cut mid-stream
    // (which leaves a decompressor waiting forever) would otherwise never settle.
    const hardLimit = setTimeout(() => {
      req.destroy();
      rawReject(new Error("timeout"));
    }, TIMEOUT_MS + 2_000);
    const resolve = (value: { status: number; headers: http.IncomingHttpHeaders; body: string }) => {
      clearTimeout(hardLimit);
      rawResolve(value);
    };
    const reject = (error: unknown) => {
      clearTimeout(hardLimit);
      rawReject(error);
    };
    const client = url.protocol === "https:" ? https : http;
    const req = client.request(
      url,
      {
        method: "GET",
        lookup: safeLookup,
        timeout: TIMEOUT_MS,
        headers: {
          "User-Agent": USER_AGENT,
          Accept: accept,
          "Accept-Encoding": "gzip, deflate, br",
          "Accept-Language": "fr-FR,fr;q=0.9",
        },
      },
      (res) => {
        const status = res.statusCode ?? 0;
        if (status >= 300 && status < 400) {
          res.resume();
          resolve({ status, headers: res.headers, body: "" });
          return;
        }
        const declared = Number(res.headers["content-length"] ?? "0");
        if (declared > MAX_BYTES) {
          res.destroy();
          reject(new FetchBlockedError("too_large"));
          return;
        }
        const encoding = String(res.headers["content-encoding"] ?? "").toLowerCase();
        const stream =
          encoding === "gzip"
            ? res.pipe(zlib.createGunzip())
            : encoding === "deflate"
              ? res.pipe(zlib.createInflate())
              : encoding === "br"
                ? res.pipe(zlib.createBrotliDecompress())
                : res;
        const chunks: Buffer[] = [];
        let size = 0;
        stream.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            res.destroy();
            stream.destroy();
            reject(new FetchBlockedError("too_large"));
            return;
          }
          chunks.push(chunk);
        });
        stream.on("end", () =>
          resolve({ status, headers: res.headers, body: Buffer.concat(chunks).toString("utf8") }),
        );
        stream.on("error", reject);
        res.on("aborted", () => reject(new Error("aborted")));
      },
    );
    req.on("timeout", () => req.destroy(new Error("timeout")));
    req.on("error", reject);
    req.end();
  });
}

/**
 * GET with SSRF protection: public hosts only, re-validated on every redirect (max 3),
 * bounded size and time, text content only. The body is untrusted data.
 */
export async function safeFetch(raw: string, accept = "text/html,text/plain;q=0.9"): Promise<FetchedPage> {
  let url = assertPublicUrl(raw);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
    const res = await requestOnce(url, accept);
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.location;
      if (!location) throw new FetchBlockedError("redirect");
      url = assertPublicUrl(new URL(location, url));
      continue;
    }
    const contentType = String(res.headers["content-type"] ?? "").toLowerCase();
    if (res.status === 200 && !/text\/(html|plain)|application\/xhtml/.test(contentType)) {
      throw new FetchBlockedError("content_type");
    }
    return { url: url.toString(), status: res.status, contentType, body: res.body };
  }
  throw new FetchBlockedError("too_many_redirects");
}

/** Does the domain accept e-mail? (MX records, no message is ever sent.) */
export async function hasMx(domain: string) {
  try {
    const records = await resolver.resolveMx(domain);
    return records.some((r) => r.exchange && r.exchange !== ".");
  } catch {
    return false;
  }
}

const resolver = new Resolver({ timeout: 2_000, tries: 1 });

/** Cheap existence check for guessed domains: public A or AAAA records, no connection made. */
export async function hasAddress(host: string) {
  for (const resolve of [resolver.resolve4.bind(resolver), resolver.resolve6.bind(resolver)]) {
    try {
      const addresses = await resolve(host);
      if (addresses.length > 0) return addresses.every((a) => !isBlockedAddress(a));
    } catch {
      // NXDOMAIN, no record of this family or timeout.
    }
  }
  return false;
}

export async function resolves(host: string) {
  try {
    const addresses = await dnsLookup(host, { all: true });
    return addresses.length > 0 && addresses.every((a) => !isBlockedAddress(a.address));
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------------------
// robots.txt
// ---------------------------------------------------------------------------

type Rules = { allow: string[]; disallow: string[] };

/** Rules of the most specific group matching our agent ("reffobot", else "*"). */
export function parseRobots(text: string, agent = "reffobot"): Rules {
  const groups: { agents: string[]; rules: Rules }[] = [];
  let current: { agents: string[]; rules: Rules } | null = null;
  let lastWasAgent = false;
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/#.*$/, "").trim();
    const match = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!match) continue;
    const key = match[1]!.toLowerCase();
    const value = match[2]!.trim();
    if (key === "user-agent") {
      if (!current || !lastWasAgent) {
        current = { agents: [], rules: { allow: [], disallow: [] } };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (!current) continue;
    if (key === "allow" && value) current.rules.allow.push(value);
    if (key === "disallow" && value) current.rules.disallow.push(value);
  }
  const own = groups.find((g) => g.agents.some((a) => a !== "*" && agent.includes(a)));
  const any = groups.find((g) => g.agents.includes("*"));
  return (own ?? any)?.rules ?? { allow: [], disallow: [] };
}

function ruleMatches(rule: string, path: string) {
  const anchored = rule.endsWith("$");
  const pattern = rule
    .replace(/\$$/, "")
    .replace(/[.+?^${}()|[\]\\]/g, "\\$&")
    .replace(/\*/g, ".*");
  return new RegExp(`^${pattern}${anchored ? "$" : ""}`).test(path);
}

/** Longest matching rule wins; Allow wins ties. */
export function robotsAllows(rules: Rules, path: string) {
  const best = (list: string[]) =>
    list.filter((r) => ruleMatches(r, path)).reduce((m, r) => Math.max(m, r.length), -1);
  const allow = best(rules.allow);
  const disallow = best(rules.disallow);
  return disallow < 0 || allow >= disallow;
}

/**
 * robots.txt of an origin: a missing file (4xx) means no restriction; a server error or an
 * unreachable file means stay away, like major crawlers do.
 */
export async function loadRobots(origin: string): Promise<Rules | "forbidden"> {
  try {
    const res = await safeFetch(`${origin}/robots.txt`, "text/plain");
    if (res.status >= 500) return "forbidden";
    if (res.status !== 200) return { allow: [], disallow: [] };
    return parseRobots(res.body);
  } catch (error) {
    if (error instanceof FetchBlockedError && error.message === "content_type") {
      return { allow: [], disallow: [] };
    }
    return "forbidden";
  }
}
