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
  MFA_REQUIRED: "MFA_REQUIRED",
  QUOTA_EXCEEDED: "QUOTA_EXCEEDED",
  SUBSCRIPTION_READ_ONLY: "SUBSCRIPTION_READ_ONLY",
  INVALID_STATE: "INVALID_STATE",
  VALIDATION_ERROR: "VALIDATION_ERROR",
  LAST_OWNER: "INVALID_STATE",
  IMMUTABLE_FIELD: "INVALID_STATE",
  IMMUTABLE_RECORD: "INVALID_STATE",
  ORGANIZATION_LIMIT_REACHED: "QUOTA_EXCEEDED",
  INVITATION_INVALID: "INVITATION_INVALID",
  INVITATION_EXPIRED: "INVITATION_EXPIRED",
  INVITATION_EMAIL_MISMATCH: "INVITATION_EMAIL_MISMATCH",
  EMAIL_NOT_VERIFIED: "EMAIL_NOT_VERIFIED",
  SIGNED_AMOUNT_REQUIRED: "VALIDATION_ERROR",
  COMMISSION_ALREADY_PAID: "INVALID_STATE",
  NOTHING_TO_PAY: "INVALID_STATE",
  COMMISSION_NOT_PENDING: "INVALID_STATE",
  CLIENT_PAID_ON_INVALID: "VALIDATION_ERROR",
  PAYOUT_MODE_REQUIRED: "INVALID_STATE",
  PAYOUT_MODE_UNAVAILABLE: "INVALID_STATE",
  PAYOUT_MODE_LOCKED: "INVALID_STATE",
  FREE_TIER_RESTRICTED: "INVALID_STATE",
  ORGANIZATION_SUBSCRIBED: "INVALID_STATE",
  PAYOUT_ACCOUNT_REQUIRED: "INVALID_STATE",
  MANDATE_REQUIRED: "INVALID_STATE",
  TERMS_NOT_ACCEPTED: "INVALID_STATE",
  PARTNER_ARCHIVED: "INVALID_STATE",
};

const DOMAIN_MESSAGES: Partial<Record<string, string>> = {
  SIGNED_AMOUNT_REQUIRED: "Indiquez le montant signé : il sert au calcul de la commission.",
  COMMISSION_ALREADY_PAID:
    "La commission de cette affaire a déjà été versée : elle ne peut plus quitter les étapes signées.",
  NOTHING_TO_PAY:
    "Il n'y a plus de commission à verser pour ce mois : la liste a peut-être déjà été réglée.",
  COMMISSION_NOT_PENDING:
    "Cette commission n'est plus en attente d'encaissement : elle a déjà été validée ou versée.",
  CLIENT_PAID_ON_INVALID:
    "La date d'encaissement doit être comprise entre la signature de l'affaire et aujourd'hui.",
  PAYOUT_MODE_REQUIRED:
    "Choisissez d'abord le paiement hors plateforme comme mode de versement des commissions.",
  PAYOUT_MODE_UNAVAILABLE: "Le paiement via la plateforme n'est pas encore disponible.",
  PAYOUT_MODE_LOCKED:
    "Le mode de versement des commissions a déjà été choisi : il ne peut plus être modifié.",
  FREE_TIER_RESTRICTED:
    "Le paiement des commissions via Reffo est réservé aux abonnés : abonnez-vous pour l'activer.",
  ORGANIZATION_SUBSCRIBED:
    "Cette organisation a déjà un abonnement Stripe : la période gratuite ne peut plus être modifiée.",
  PAYOUT_ACCOUNT_REQUIRED:
    "Configurez votre compte de versement (page Paiements) avant de transmettre une affaire à cette entreprise.",
  MANDATE_REQUIRED:
    "Signez d'abord le mandat de prélèvement SEPA (page Commissions) pour inviter des apporteurs.",
  TERMS_NOT_ACCEPTED:
    "Les modalités du paiement via Reffo ont changé : relisez-les et acceptez-les à nouveau.",
  PARTNER_ARCHIVED: "Cet apporteur est archivé : la conversation n'accepte plus de messages.",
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
