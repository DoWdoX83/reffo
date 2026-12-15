import { preflight } from "@/security/cors";

export { getPartnerUnreadMessages as GET } from "@/modules/messages/messages.controller";
export const OPTIONS = preflight;
