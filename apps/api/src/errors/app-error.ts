import type { ApiErrorCode, ApiErrorDetail } from "@reffo/types";

const STATUS: Record<ApiErrorCode, number> = {
  VALIDATION_ERROR: 422,
  BAD_REQUEST: 400,
  UNAUTHENTICATED: 401,
  MFA_REQUIRED: 403,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INVALID_STATE: 409,
  QUOTA_EXCEEDED: 403,
  SUBSCRIPTION_READ_ONLY: 403,
  ORGANIZATION_SUSPENDED: 403,
  IDEMPOTENCY_CONFLICT: 409,
  RATE_LIMITED: 429,
  PAYLOAD_TOO_LARGE: 413,
  UNSUPPORTED_MEDIA_TYPE: 415,
  INVITATION_INVALID: 400,
  INVITATION_EXPIRED: 410,
  INVITATION_EMAIL_MISMATCH: 403,
  EMAIL_NOT_VERIFIED: 403,
  SERVICE_UNAVAILABLE: 503,
  INTERNAL_ERROR: 500,
};

// French defaults; the code is the stable contract, messages are localizable.
const MESSAGES: Record<ApiErrorCode, string> = {
  VALIDATION_ERROR: "Les données transmises sont invalides.",
  BAD_REQUEST: "La requête est invalide.",
  UNAUTHENTICATED: "Authentification requise.",
  MFA_REQUIRED: "Une authentification à deux facteurs est requise.",
  FORBIDDEN: "Vous n'avez pas les droits nécessaires pour cette action.",
  NOT_FOUND: "Ressource introuvable.",
  CONFLICT: "Cette ressource existe déjà ou a été modifiée entre-temps.",
  INVALID_STATE: "Cette action n'est pas possible dans l'état actuel de la ressource.",
  QUOTA_EXCEEDED: "La limite de votre offre est atteinte.",
  SUBSCRIPTION_READ_ONLY:
    "Votre abonnement ne permet plus de modifier les données (lecture seule).",
  ORGANIZATION_SUSPENDED: "Cette organisation est suspendue.",
  IDEMPOTENCY_CONFLICT: "Cette clé d'idempotence a déjà été utilisée pour une autre requête.",
  RATE_LIMITED: "Trop de requêtes. Veuillez réessayer dans quelques instants.",
  PAYLOAD_TOO_LARGE: "La requête est trop volumineuse.",
  UNSUPPORTED_MEDIA_TYPE: "Le format de la requête n'est pas pris en charge.",
  INVITATION_INVALID: "Cette invitation n'est pas valide.",
  INVITATION_EXPIRED: "Cette invitation a expiré.",
  INVITATION_EMAIL_MISMATCH: "Cette invitation est destinée à une autre adresse e-mail.",
  EMAIL_NOT_VERIFIED: "Veuillez d'abord confirmer votre adresse e-mail.",
  SERVICE_UNAVAILABLE: "Le service est momentanément indisponible.",
  INTERNAL_ERROR: "Une erreur inattendue est survenue.",
};

export class AppError extends Error {
  readonly code: ApiErrorCode;
  readonly status: number;
  readonly details: ApiErrorDetail[];

  constructor(code: ApiErrorCode, message?: string, details: ApiErrorDetail[] = []) {
    super(message ?? MESSAGES[code]);
    this.code = code;
    this.status = STATUS[code];
    this.details = details;
  }
}

export const notFound = () => new AppError("NOT_FOUND");
export const forbidden = (message?: string) => new AppError("FORBIDDEN", message);
