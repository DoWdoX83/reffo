import "server-only";
import { notificationsQuerySchema } from "@reffo/validation";
import { authed } from "@/lib/http/route";
import { noContent, ok, paginationMeta } from "@/lib/http/response";
import { notificationsService } from "./notifications.service";

export const listNotifications = authed(async (ctx) => {
  const query = ctx.query(notificationsQuerySchema);
  const { items, total, unclicked } = await notificationsService.list(ctx, query);
  return ok(items, { ...paginationMeta(query.page, query.pageSize, total), unclicked });
});

export const clickNotification = authed(async (ctx) => {
  await notificationsService.click(ctx, ctx.params.notificationId ?? "");
  return noContent();
});
