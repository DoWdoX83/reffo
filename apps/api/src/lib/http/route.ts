import "server-only";
import { createUserClient, type DbClient } from "@reffo/database";
import type { ApiErrorBody } from "@reffo/types";
import { type z, ZodError } from "zod";
import { databaseConfig } from "@/config/env";
import { AppError } from "@/errors/app-error";
import { mapPostgresError } from "@/errors/postgres";
import { createLogger, type Logger } from "@/lib/logger";
import { authenticate, type AuthUser } from "@/security/authenticate";
import { corsHeaders } from "@/security/cors";
import {
  clientIp,
  enforceRateLimit,
  type RateLimitPolicy,
  type RateLimitResult,
} from "@/security/rate-limit";
import type { HandlerResult } from "./response";

const MAX_BODY_BYTES = 1_000_000;
const REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

type BaseContext = {
  request: Request;
  requestId: string;
  params: Record<string, string>;
  log: Logger;
  ip: string;
  /** Parses and validates the query string. */
  query: <S extends z.ZodType>(schema: S) => z.infer<S>;
  /** Parses and validates the JSON body. */
  body: <S extends z.ZodType>(schema: S) => Promise<z.infer<S>>;
  /** Reads a multipart body (file uploads) up to `maxBytes`. */
  formData: (maxBytes: number) => Promise<FormData>;
};

export type PublicContext = BaseContext & { user: AuthUser | null };
export type AuthedContext = BaseContext & {
  user: AuthUser;
  /** Supabase client bound to the caller's JWT: every query is subject to RLS. */
  db: DbClient;
};

type RouteOptions = {
  rateLimit?: RateLimitPolicy;
  /** Requires a platform-admin-grade session (aal2). Platform role is checked by the module. */
  requireMfa?: boolean;
};

type RouteContext = { params: Promise<Record<string, string | string[]>> };

/** Thrown values from PostgREST calls are plain objects with a `code`. */
export function isPgError(error: unknown): error is { code: string; message: string } {
  return typeof error === "object" && error !== null && "code" in error && "message" in error;
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ZodError) {
    return new AppError(
      "VALIDATION_ERROR",
      undefined,
      error.issues.map((issue) => ({
        path: issue.path.join("."),
        code: issue.code,
        message: issue.message,
      })),
    );
  }
  if (isPgError(error)) return mapPostgresError(error);
  return new AppError("INTERNAL_ERROR");
}

function rateLimitHeaders(result: RateLimitResult): Record<string, string> {
  if (!result) return {};
  return {
    "RateLimit-Limit": String(result.limit),
    "RateLimit-Remaining": String(result.remaining),
    "RateLimit-Reset": String(
      Math.max(0, Math.ceil((result.resetAt.getTime() - Date.now()) / 1000)),
    ),
  };
}

function buildContext(
  request: Request,
  params: Record<string, string>,
  requestId: string,
  log: Logger,
) {
  let bodyRead = false;
  const ctx: BaseContext = {
    request,
    requestId,
    params,
    log,
    ip: clientIp(request),
    query: (schema) => schema.parse(Object.fromEntries(new URL(request.url).searchParams)),
    body: async (schema) => {
      if (bodyRead) throw new AppError("BAD_REQUEST");
      bodyRead = true;
      const type = request.headers.get("content-type") ?? "";
      if (!type.toLowerCase().startsWith("application/json")) {
        throw new AppError("UNSUPPORTED_MEDIA_TYPE");
      }
      const length = Number(request.headers.get("content-length") ?? "0");
      if (length > MAX_BODY_BYTES) throw new AppError("PAYLOAD_TOO_LARGE");
      const text = await request.text();
      if (text.length > MAX_BODY_BYTES) throw new AppError("PAYLOAD_TOO_LARGE");
      let json: unknown;
      try {
        json = text ? JSON.parse(text) : {};
      } catch {
        throw new AppError("BAD_REQUEST", "Le corps de la requête n'est pas un JSON valide.");
      }
      return schema.parse(json);
    },
    formData: async (maxBytes) => {
      if (bodyRead) throw new AppError("BAD_REQUEST");
      bodyRead = true;
      const type = request.headers.get("content-type") ?? "";
      if (!type.toLowerCase().startsWith("multipart/form-data")) {
        throw new AppError("UNSUPPORTED_MEDIA_TYPE");
      }
      const length = Number(request.headers.get("content-length") ?? "0");
      if (!length || length > maxBytes) throw new AppError("PAYLOAD_TOO_LARGE");
      try {
        return await request.formData();
      } catch {
        throw new AppError("BAD_REQUEST", "Le formulaire envoyé est illisible.");
      }
    },
  };
  return ctx;
}

function respond(
  request: Request,
  requestId: string,
  result: HandlerResult,
  extra: Record<string, string>,
): Response {
  const headers = new Headers({
    "X-Request-Id": requestId,
    // Personalized responses are never cached by shared caches.
    "Cache-Control": "private, no-store",
    ...corsHeaders(request),
    ...extra,
    ...result.headers,
  });
  if (result.status === 204 || result.body === null) {
    return new Response(null, { status: result.status, headers });
  }
  if (result.body instanceof Response) return result.body;
  if (typeof result.body === "string") {
    return new Response(result.body, { status: result.status, headers });
  }
  headers.set("Content-Type", "application/json; charset=utf-8");
  return new Response(JSON.stringify(result.body), { status: result.status, headers });
}

function makeHandler<C>(
  mode: "public" | "authed",
  options: RouteOptions,
  handler: (ctx: C) => Promise<HandlerResult>,
) {
  return async (request: Request, context: RouteContext): Promise<Response> => {
    const started = performance.now();
    const incoming = request.headers.get("x-request-id");
    const requestId = incoming && REQUEST_ID.test(incoming) ? incoming : crypto.randomUUID();
    const url = new URL(request.url);
    const log = createLogger({ requestId, method: request.method, path: url.pathname });
    let rate: RateLimitResult = null;
    let userId: string | undefined;

    try {
      const rawParams = context?.params ? await context.params : {};
      const params = Object.fromEntries(
        Object.entries(rawParams).map(([k, v]) => [k, Array.isArray(v) ? v.join("/") : v]),
      );
      const base = buildContext(request, params, requestId, log);
      const user = await authenticate(request);
      userId = user?.id;

      if (mode === "authed" && !user) throw new AppError("UNAUTHENTICATED");
      if (options.requireMfa && user?.aal !== "aal2") throw new AppError("MFA_REQUIRED");

      const routeKey = `${request.method}:${url.pathname.replace(/[0-9a-f-]{36}/gi, ":id")}`;
      const policy =
        options.rateLimit ?? (user ? (request.method === "GET" ? "default" : "write") : "public");
      const subject =
        policy === "sensitive" ? `${base.ip}:${user?.id ?? "anon"}` : (user?.id ?? base.ip);
      rate = await enforceRateLimit(policy, subject, routeKey, log);

      const ctx =
        mode === "authed" && user
          ? { ...base, user, db: createUserClient(databaseConfig(), user.accessToken, requestId) }
          : { ...base, user };

      const result = await handler(ctx as C);
      const response = respond(request, requestId, result, rateLimitHeaders(rate));
      log.info("request.completed", {
        status: response.status,
        durationMs: Math.round(performance.now() - started),
        userId,
      });
      return response;
    } catch (error) {
      const appError = toAppError(error);
      const level = appError.status >= 500 ? "error" : "warn";
      log[level]("request.failed", {
        status: appError.status,
        code: appError.code,
        durationMs: Math.round(performance.now() - started),
        userId,
        // Internal details stay in the logs, never in the response.
        cause: appError.status >= 500 ? String((error as Error)?.message ?? error) : undefined,
        pgCode: isPgError(error) ? error.code : undefined,
      });
      const body: ApiErrorBody = {
        error: {
          code: appError.code,
          message: appError.message,
          details: appError.details,
          requestId,
        },
      };
      const limitInfo = (error as { rateLimit?: RateLimitResult }).rateLimit ?? rate;
      const extra = rateLimitHeaders(limitInfo);
      if (appError.code === "RATE_LIMITED" && limitInfo) {
        extra["Retry-After"] = extra["RateLimit-Reset"] ?? "60";
      }
      return respond(request, requestId, { status: appError.status, body }, extra);
    }
  };
}

/** Endpoint requiring an authenticated user. */
export function authed(
  handler: (ctx: AuthedContext) => Promise<HandlerResult>,
  options: RouteOptions = {},
) {
  return makeHandler<AuthedContext>("authed", options, handler);
}

/** Endpoint reachable without authentication (user is resolved when a token is present). */
export function publicRoute(
  handler: (ctx: PublicContext) => Promise<HandlerResult>,
  options: RouteOptions = {},
) {
  return makeHandler<PublicContext>("public", options, handler);
}

/** Unwraps a PostgREST result, mapping errors to API errors. */
export function unwrap<T>(result: { data: T; error: unknown }): NonNullable<T> {
  if (result.error) throw result.error;
  if (result.data === null || result.data === undefined) throw new AppError("NOT_FOUND");
  return result.data as NonNullable<T>;
}
