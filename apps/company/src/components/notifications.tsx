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

export function CompanyNotificationBell({
  organizationId,
  initial,
}: {
  organizationId: string;
  initial: NotificationsPage | null;
}) {
  return (
    <NotificationBell
      app="company"
      initial={initial}
      seeAllHref={`/o/${organizationId}/notifications`}
      actions={actions}
    />
  );
}

export function CompanyNotificationList({
  organizationId,
  page,
}: {
  organizationId: string;
  page: NotificationsPage;
}) {
  return (
    <NotificationList
      app="company"
      page={page}
      basePath={`/o/${organizationId}/notifications`}
      click={clickNotificationAction}
    />
  );
}
