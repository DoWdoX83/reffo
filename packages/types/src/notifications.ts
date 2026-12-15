import type { PaginationMeta } from "./api";

export type NotificationAudience = "company" | "partner";

export const NOTIFICATION_TYPES = [
  "company.deal_submitted",
  "company.collection_succeeded",
  "company.collection_failed",
  "company.message_received",
  "partner.deal_signed",
  "partner.commission_payable",
  "partner.payment_received",
  "partner.message_received",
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
  partnerId?: string;
  messageId?: string;
  authorName?: string;
  preview?: string;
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
