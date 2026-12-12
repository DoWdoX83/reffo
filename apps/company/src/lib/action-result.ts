import "server-only";
import { isApiError } from "@reffo/api-client";
import { getTranslations } from "next-intl/server";
import { ZodError } from "zod";

// Codes whose API message carries context worth showing as is (already in French).
const CONTEXTUAL_CODES = new Set(["INVALID_STATE", "NOT_FOUND", "VALIDATION_ERROR"]);

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; message: string; fieldErrors?: Record<string, string>; requestId?: string | null };

/** Converts API failures into a serializable, translated result for client forms. */
export async function toActionError(error: unknown): Promise<ActionResult<never>> {
  const t = await getTranslations("errors");
  if (error instanceof ZodError) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of error.issues) {
      const path = issue.path.join(".");
      if (path && !fieldErrors[path]) fieldErrors[path] = issue.message;
    }
    return { ok: false, message: t("VALIDATION_ERROR"), fieldErrors };
  }
  if (isApiError(error)) {
    const contextual = CONTEXTUAL_CODES.has(error.code) && error.status < 500;
    return {
      ok: false,
      message: contextual ? error.message : t.has(error.code) ? t(error.code) : t("generic"),
      fieldErrors: error.fieldErrors(),
      requestId: error.requestId,
    };
  }
  return { ok: false, message: t("generic") };
}
