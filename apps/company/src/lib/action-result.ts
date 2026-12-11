import "server-only";
import { isApiError } from "@reffo/api-client";
import { getTranslations } from "next-intl/server";

export type ActionResult<T = undefined> =
  | { ok: true; data: T }
  | { ok: false; message: string; fieldErrors?: Record<string, string>; requestId?: string | null };

/** Converts API failures into a serializable, translated result for client forms. */
export async function toActionError(error: unknown): Promise<ActionResult<never>> {
  const t = await getTranslations("errors");
  if (isApiError(error)) {
    return {
      ok: false,
      message: t.has(error.code) ? t(error.code) : t("generic"),
      fieldErrors: error.fieldErrors(),
      requestId: error.requestId,
    };
  }
  return { ok: false, message: t("generic") };
}
