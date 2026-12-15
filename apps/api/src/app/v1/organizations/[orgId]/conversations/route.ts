import { preflight } from "@/security/cors";

export { listCompanyConversations as GET } from "@/modules/messages/messages.controller";
export const OPTIONS = preflight;
