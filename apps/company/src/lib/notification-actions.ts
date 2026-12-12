"use server";

import {
  fetchNotifications,
  markNotificationClicked,
  realtimeSession,
} from "@reffo/auth/notifications/server";

export async function clickNotificationAction(notificationId: string) {
  if (typeof notificationId !== "string") return;
  await markNotificationClicked("company", notificationId);
}

export async function refreshNotificationsAction() {
  return fetchNotifications("company").catch(() => null);
}

export async function notificationsSessionAction() {
  return realtimeSession("company");
}
