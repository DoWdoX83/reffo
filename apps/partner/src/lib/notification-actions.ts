"use server";

import {
  fetchNotifications,
  markNotificationClicked,
  realtimeSession,
} from "@reffo/auth/notifications/server";

export async function clickNotificationAction(notificationId: string) {
  if (typeof notificationId !== "string") return;
  await markNotificationClicked("partner", notificationId);
}

export async function refreshNotificationsAction() {
  return fetchNotifications("partner").catch(() => null);
}

export async function notificationsSessionAction() {
  return realtimeSession("partner");
}
