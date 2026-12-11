import type { PaginationMeta } from "@reffo/types";

export type HandlerResult = {
  status: number;
  body: unknown;
  headers?: Record<string, string>;
};

export function ok<T>(data: T, meta: Record<string, unknown> = {}): HandlerResult {
  return { status: 200, body: { data, meta } };
}

export function created<T>(data: T, location?: string): HandlerResult {
  return { status: 201, body: { data, meta: {} }, headers: location ? { Location: location } : {} };
}

export function noContent(): HandlerResult {
  return { status: 204, body: null };
}

export function paginated<T>(items: T[], meta: PaginationMeta): HandlerResult {
  return { status: 200, body: { data: items, meta } };
}

export function paginationMeta(page: number, pageSize: number, total: number): PaginationMeta {
  return { page, pageSize, total, pageCount: Math.max(1, Math.ceil(total / pageSize)) };
}

/** Range for PostgREST `.range(from, to)` (inclusive). */
export function pageRange(page: number, pageSize: number): [number, number] {
  const from = (page - 1) * pageSize;
  return [from, from + pageSize - 1];
}

/**
 * Marks a v1 endpoint as deprecated (RFC 8594 / draft Deprecation header) while it
 * keeps working until its sunset date.
 */
export function deprecated(result: HandlerResult, sunset: Date, link?: string): HandlerResult {
  return {
    ...result,
    headers: {
      ...result.headers,
      Deprecation: "true",
      Sunset: sunset.toUTCString(),
      ...(link ? { Link: `<${link}>; rel="successor-version"` } : {}),
    },
  };
}
