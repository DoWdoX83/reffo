/** Response envelope shared by every /v1 endpoint. */
export type ApiSuccess<TData, TMeta = Record<string, never>> = {
  data: TData;
  meta: TMeta;
};

export type PaginationMeta = {
  page: number;
  pageSize: number;
  total: number;
  pageCount: number;
};

export type ApiList<TItem> = ApiSuccess<TItem[], PaginationMeta>;

export const API_ERROR_CODES = [
  "VALIDATION_ERROR",
  "BAD_REQUEST",
  "UNAUTHENTICATED",
  "MFA_REQUIRED",
  "FORBIDDEN",
  "NOT_FOUND",
  "CONFLICT",
  "INVALID_STATE",
  "QUOTA_EXCEEDED",
  "SUBSCRIPTION_READ_ONLY",
  "ORGANIZATION_SUSPENDED",
  "IDEMPOTENCY_CONFLICT",
  "RATE_LIMITED",
  "PAYLOAD_TOO_LARGE",
  "UNSUPPORTED_MEDIA_TYPE",
  "INVITATION_INVALID",
  "INVITATION_EXPIRED",
  "INVITATION_EMAIL_MISMATCH",
  "EMAIL_NOT_VERIFIED",
  "SERVICE_UNAVAILABLE",
  "INTERNAL_ERROR",
] as const;

export type ApiErrorCode = (typeof API_ERROR_CODES)[number];

export type ApiErrorDetail = {
  path?: string;
  code?: string;
  message: string;
};

export type ApiErrorBody = {
  error: {
    code: ApiErrorCode;
    message: string;
    details: ApiErrorDetail[];
    requestId: string;
  };
};
