import { z } from "zod";

export const notificationsQuerySchema = z.object({
  audience: z.enum(["company", "partner"]),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});
export type NotificationsQuery = z.infer<typeof notificationsQuerySchema>;
