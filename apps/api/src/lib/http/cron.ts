import "server-only";
import { timingSafeEqual } from "node:crypto";
import { env } from "@/config/env";
import { createLogger, type Logger } from "@/lib/logger";

export const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8" },
  });

function authorized(request: Request, secret: string) {
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** Scheduled job guarded by `Authorization: Bearer $CRON_SECRET`. */
export function cronJob(
  path: string,
  run: (log: Logger, request: Request) => Promise<unknown>,
  options: { ready?: () => boolean } = {},
) {
  return async (request: Request): Promise<Response> => {
    const log = createLogger({ requestId: crypto.randomUUID(), path });
    const secret = env().CRON_SECRET;
    if (!secret || (options.ready && !options.ready())) {
      log.error("cron.not_configured");
      return json(503, { error: "not configured" });
    }
    if (!authorized(request, secret)) return json(401, { error: "unauthorized" });
    return json(200, await run(log, request));
  };
}
