import type { AppNotification, NotificationsMeta } from "@reffo/types";

export type NotificationsApp = "company" | "partner";

export type NotificationsPage = { items: AppNotification[]; meta: NotificationsMeta };

export type RealtimeSession = {
  userId: string;
  accessToken: string;
  /** Epoch milliseconds. */
  expiresAt: number;
  url: string;
  publishableKey: string;
};

/** Server actions provided by each app. */
export type NotificationActions = {
  click: (notificationId: string) => Promise<void>;
  refresh: () => Promise<NotificationsPage | null>;
  session: () => Promise<RealtimeSession | null>;
};
