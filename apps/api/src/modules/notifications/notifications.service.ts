import "server-only";
import type { AppNotification, NotificationData, NotificationType } from "@reffo/types";
import { uuidSchema, type NotificationsQuery } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import { pageRange } from "@/lib/http/response";
import type { AuthedContext } from "@/lib/http/route";

const COLUMNS = "id, type, organization_id, data, clicked_at, created_at";

type Row = {
  id: string;
  type: string;
  organization_id: string | null;
  data: unknown;
  clicked_at: string | null;
  created_at: string;
};

function toNotification(row: Row): AppNotification {
  return {
    id: row.id,
    type: row.type as NotificationType,
    organizationId: row.organization_id,
    data: (row.data ?? {}) as NotificationData,
    clickedAt: row.clicked_at,
    createdAt: row.created_at,
  };
}

export const notificationsService = {
  async list(ctx: AuthedContext, query: NotificationsQuery) {
    const prefix = `${query.audience}.%`;
    const [from, to] = pageRange(query.page, query.pageSize);
    const [page, unclicked] = await Promise.all([
      ctx.db
        .from("notifications")
        .select(COLUMNS, { count: "exact" })
        .eq("user_id", ctx.user.id)
        .like("type", prefix)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false })
        .range(from, to),
      ctx.db
        .from("notifications")
        .select("id", { count: "exact", head: true })
        .eq("user_id", ctx.user.id)
        .like("type", prefix)
        .is("clicked_at", null),
    ]);
    if (page.error) throw page.error;
    if (unclicked.error) throw unclicked.error;
    return {
      items: (page.data ?? []).map(toNotification),
      total: page.count ?? 0,
      unclicked: unclicked.count ?? 0,
    };
  },

  async click(ctx: AuthedContext, notificationId: string): Promise<void> {
    if (!uuidSchema.safeParse(notificationId).success) throw new AppError("NOT_FOUND");
    const { data, error } = await ctx.db
      .from("notifications")
      .update({ clicked_at: new Date().toISOString() })
      .eq("id", notificationId)
      .eq("user_id", ctx.user.id)
      .is("clicked_at", null)
      .select("id");
    if (error) throw error;
    if (data.length > 0) return;
    const existing = await ctx.db
      .from("notifications")
      .select("id")
      .eq("id", notificationId)
      .maybeSingle();
    if (existing.error) throw existing.error;
    if (!existing.data) throw new AppError("NOT_FOUND");
  },
};
