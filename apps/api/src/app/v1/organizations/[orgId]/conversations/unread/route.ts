import { preflight } from "@/security/cors";

export { getCompanyUnreadMessages as GET } from "@/modules/messages/messages.controller";
export const OPTIONS = preflight;
