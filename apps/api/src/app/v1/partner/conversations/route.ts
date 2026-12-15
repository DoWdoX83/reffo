import { preflight } from "@/security/cors";

export { listPartnerConversations as GET } from "@/modules/messages/messages.controller";
export const OPTIONS = preflight;
