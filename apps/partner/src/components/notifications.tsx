"use client";

import {
  NotificationBell,
  NotificationList,
  type NotificationsPage,
} from "@reffo/auth/notifications";
import {
  clickNotificationAction,
  notificationsSessionAction,
  refreshNotificationsAction,
} from "@/lib/notification-actions";

const actions = {
  click: clickNotificationAction,
  refresh: refreshNotificationsAction,
  session: notificationsSessionAction,
};

export function PartnerNotificationBell({ initial }: { initial: NotificationsPage | null }) {
  return (
    <NotificationBell app="partner" initial={initial} seeAllHref="/notifications" actions={actions} />
  );
}

export function PartnerNotificationList({ page }: { page: NotificationsPage }) {
  return (
    <NotificationList
      app="partner"
      page={page}
      basePath="/notifications"
      click={clickNotificationAction}
    />
  );
}
