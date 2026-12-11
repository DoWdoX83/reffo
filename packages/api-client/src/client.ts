import type { ApiErrorBody, ApiErrorCode, ApiErrorDetail } from "@reffo/types";

export class ApiError extends Error {
  readonly status: number;
  readonly code: ApiErrorCode;
  readonly details: ApiErrorDetail[];
  readonly requestId: string | null;

  constructor(status: number, body: Partial<ApiErrorBody["error"]> | undefined) {
    super(body?.message ?? "Une erreur inattendue est survenue.");
    this.name = "ApiError";
    this.status = status;
    this.code = body?.code ?? "INTERNAL_ERROR";
    this.details = body?.details ?? [];
    this.requestId = body?.requestId ?? null;
  }

  /** Field errors keyed by dotted path, ready for form libraries. */
  fieldErrors(): Record<string, string> {
    const out: Record<string, string> = {};
    for (const d of this.details) if (d.path && !out[d.path]) out[d.path] = d.message;
    return out;
  }
}

export function isApiError(error: unknown): error is ApiError {
  return error instanceof ApiError;
}

type Query = Record<string, string | number | boolean | null | undefined>;

export type RequestOptions = {
  query?: Query;
  body?: unknown;
  idempotencyKey?: string;
  signal?: AbortSignal;
  headers?: Record<string, string>;
};

export type ApiClientOptions = {
  /** Browser: the app's own BFF prefix (e.g. "/bff"). Server: the API origin. */
  baseUrl: string;
  /** Server-side only: returns the user's access token, forwarded as a Bearer token. */
  getAccessToken?: () => Promise<string | null>;
  fetch?: typeof fetch;
  requestId?: string;
  /** Sent with every request (the browser client adds the BFF CSRF header). */
  defaultHeaders?: Record<string, string>;
};

/** Browser client for a frontend's own BFF (`/bff/v1/...` on the same origin). */
export function createBrowserApiClient(basePath = "/bff") {
  return createApiClient({ baseUrl: basePath, defaultHeaders: { "X-Reffo-Bff": "1" } });
}

export type ApiClient = {
  get<T>(path: string, options?: RequestOptions): Promise<T>;
  post<T>(path: string, options?: RequestOptions): Promise<T>;
  patch<T>(path: string, options?: RequestOptions): Promise<T>;
  put<T>(path: string, options?: RequestOptions): Promise<T>;
  delete<T>(path: string, options?: RequestOptions): Promise<T>;
  /** Raw response (CSV exports, downloads). Throws ApiError on non-2xx. */
  raw(method: string, path: string, options?: RequestOptions): Promise<Response>;
};

function buildUrl(baseUrl: string, path: string, query?: Query) {
  const url = `${baseUrl.replace(/\/$/, "")}/${path.replace(/^\//, "")}`;
  if (!query) return url;
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== "") params.set(k, String(v));
  }
  const qs = params.toString();
  return qs ? `${url}?${qs}` : url;
}

async function toApiError(response: Response): Promise<ApiError> {
  let body: Partial<ApiErrorBody> | undefined;
  try {
    body = (await response.json()) as Partial<ApiErrorBody>;
  } catch {
    body = undefined;
  }
  return new ApiError(response.status, body?.error);
}

/**
 * Typed HTTP client for the reffo API. Paths are relative to /v1 (e.g. "me",
 * "organizations/123/partners"). Successful responses are returned as the full
 * `{ data, meta }` envelope so pagination metadata stays available.
 */
export function createApiClient(options: ApiClientOptions): ApiClient {
  const doFetch = options.fetch ?? fetch;

  async function raw(method: string, path: string, req: RequestOptions = {}) {
    const headers: Record<string, string> = {
      Accept: "application/json",
      ...options.defaultHeaders,
      ...req.headers,
    };
    if (req.body !== undefined) headers["Content-Type"] = "application/json";
    if (req.idempotencyKey) headers["Idempotency-Key"] = req.idempotencyKey;
    if (options.requestId) headers["X-Request-Id"] = options.requestId;
    if (options.getAccessToken) {
      const token = await options.getAccessToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    }
    const response = await doFetch(
      buildUrl(options.baseUrl, `v1/${path.replace(/^\/?(v1\/)?/, "")}`, req.query),
      {
        method,
        headers,
        body: req.body === undefined ? undefined : JSON.stringify(req.body),
        signal: req.signal,
        cache: "no-store",
        credentials: "same-origin",
      },
    );
    if (!response.ok) throw await toApiError(response);
    return response;
  }

  async function json<T>(method: string, path: string, req?: RequestOptions): Promise<T> {
    const response = await raw(method, path, req);
    if (response.status === 204) return undefined as T;
    return (await response.json()) as T;
  }

  return {
    get: (path, req) => json("GET", path, req),
    post: (path, req) => json("POST", path, req),
    patch: (path, req) => json("PATCH", path, req),
    put: (path, req) => json("PUT", path, req),
    delete: (path, req) => json("DELETE", path, req),
    raw,
  };
}
