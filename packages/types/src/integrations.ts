export type CrmFieldMapping = { source: string; key: string };

export type CrmIntegration = {
  enabled: boolean;
  endpointUrl: string;
  hasToken: boolean;
  /** Last characters of the token, e.g. "••••a1b2". The token itself is never returned. */
  tokenHint: string | null;
  fieldMapping: CrmFieldMapping[];
  updatedAt: string;
};

export type CrmDeliveryTrigger = "deal.submitted" | "test" | "retry";

export type CrmDelivery = {
  id: string;
  dealId: string | null;
  dealReference: string | null;
  trigger: CrmDeliveryTrigger;
  status: "succeeded" | "failed";
  httpStatus: number | null;
  error: string | null;
  durationMs: number;
  requestBody: unknown;
  responseExcerpt: string | null;
  createdAt: string;
};
