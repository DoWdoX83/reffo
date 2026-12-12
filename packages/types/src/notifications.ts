import type { PaginationMeta } from "./api";

export type NotificationAudience = "company" | "partner";

export const NOTIFICATION_TYPES = [
  "company.deal_submitted",
  "company.collection_succeeded",
  "company.collection_failed",
  "partner.deal_signed",
  "partner.commission_payable",
  "partner.payment_received",
] as const;

export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

/** Rendering parameters captured when the event happened (localized on display). */
export type NotificationData = {
  dealId?: string;
  commissionId?: string;
  statementId?: string;
  collectionId?: string;
  reference?: string;
  prospect?: string;
  partnerName?: string;
  organizationName?: string;
  amountMinor?: number;
  currency?: string;
  periodMonth?: string;
  number?: string;
  method?: string;
};

export type AppNotification = {
  id: string;
  type: NotificationType;
  organizationId: string | null;
  data: NotificationData;
  clickedAt: string | null;
  createdAt: string;
};

export type NotificationsMeta = PaginationMeta & { unclicked: number };
