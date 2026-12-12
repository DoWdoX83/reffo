import { preflight } from "@/security/cors";

export { listNotifications as GET } from "@/modules/notifications/notifications.controller";
export const OPTIONS = preflight;
