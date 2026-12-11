import type { ApiErrorCode } from "@reffo/types";
import { AppError } from "./app-error";

type PgLikeError = {
  code?: string;
  message?: string;
  details?: string | null;
  hint?: string | null;
};

// Domain exceptions raised by SQL functions start with an upper-case token.
const DOMAIN_CODES: Record<string, ApiErrorCode> = {
  FORBIDDEN: "FORBIDDEN",
  NOT_FOUND: "NOT_FOUND",
  UNAUTHENTICATED: "UNAUTHENTICATED",
  QUOTA_EXCEEDED: "QUOTA_EXCEEDED",
  SUBSCRIPTION_READ_ONLY: "SUBSCRIPTION_READ_ONLY",
  INVALID_STATE: "INVALID_STATE",
  LAST_OWNER: "INVALID_STATE",
  IMMUTABLE_FIELD: "INVALID_STATE",
  IMMUTABLE_RECORD: "INVALID_STATE",
  ORGANIZATION_LIMIT_REACHED: "QUOTA_EXCEEDED",
  INVITATION_INVALID: "INVITATION_INVALID",
  INVITATION_EXPIRED: "INVITATION_EXPIRED",
  INVITATION_EMAIL_MISMATCH: "INVITATION_EMAIL_MISMATCH",
  EMAIL_NOT_VERIFIED: "EMAIL_NOT_VERIFIED",
};

const DOMAIN_MESSAGES: Partial<Record<string, string>> = {
  LAST_OWNER: "Une organisation doit conserver au moins un propriétaire.",
  ORGANIZATION_LIMIT_REACHED: "Vous avez atteint le nombre maximal d'organisations.",
};

/** Translates a PostgREST / PostgreSQL error into a safe, stable API error. */
export function mapPostgresError(error: PgLikeError): AppError {
  const message = error.message ?? "";
  const token = /^([A-Z_]{4,})\b/.exec(message)?.[1];

  if (token && DOMAIN_CODES[token]) {
    return new AppError(DOMAIN_CODES[token], DOMAIN_MESSAGES[token]);
  }

  switch (error.code) {
    case "42501": // insufficient_privilege / RLS violation
      return new AppError("FORBIDDEN");
    case "P0002":
    case "PGRST116": // .single() with no row (row hidden by RLS or missing)
      return new AppError("NOT_FOUND");
    case "23505":
      return new AppError("CONFLICT");
    case "23503":
      return new AppError("VALIDATION_ERROR", "Une ressource référencée est introuvable.");
    case "23514":
    case "22P02":
    case "22023":
      return new AppError("VALIDATION_ERROR");
    case "57014": // statement_timeout
      return new AppError("SERVICE_UNAVAILABLE");
    default:
      return new AppError("INTERNAL_ERROR");
  }
}
