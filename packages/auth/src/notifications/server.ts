import "server-only";
import type { ApiSuccess, AppNotification, NotificationsMeta } from "@reffo/types";
import { supabasePublicConfig } from "../config";
import { createSupabaseServerClient, getSessionUser, serverApi } from "../server";
import type { NotificationsApp, NotificationsPage, RealtimeSession } from "./types";

export async function fetchNotifications(
  app: NotificationsApp,
  { page = 1, pageSize = 5 }: { page?: number; pageSize?: number } = {},
): Promise<NotificationsPage> {
  const api = await serverApi(app);
  const params = new URLSearchParams({
    audience: app,
    page: String(page),
    pageSize: String(pageSize),
  });
  const { data, meta } = await api.get<ApiSuccess<AppNotification[], NotificationsMeta>>(
    `me/notifications?${params}`,
  );
  return { items: data, meta };
}

export async function markNotificationClicked(app: NotificationsApp, notificationId: string) {
  const api = await serverApi(app);
  await api.post(`me/notifications/${encodeURIComponent(notificationId)}/click`);
}

/**
 * Short-lived credentials for the browser's Realtime subscription. Session cookies are
 * HttpOnly, so the access token is handed out explicitly; RLS restricts the stream to
 * the user's own notifications.
 */
export async function realtimeSession(app: NotificationsApp): Promise<RealtimeSession | null> {
  const user = await getSessionUser(app);
  if (!user) return null;
  const supabase = await createSupabaseServerClient(app);
  const { data } = await supabase.auth.getSession();
  if (!data.session) return null;
  const { url, publishableKey } = supabasePublicConfig();
  return {
    userId: user.id,
    accessToken: data.session.access_token,
    expiresAt: (data.session.expires_at ?? Math.floor(Date.now() / 1000) + 3600) * 1000,
    url,
    publishableKey,
  };
}
