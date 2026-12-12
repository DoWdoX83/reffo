import { preflight } from "@/security/cors";

export { clickNotification as POST } from "@/modules/notifications/notifications.controller";
export const OPTIONS = preflight;
