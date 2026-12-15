import { preflight } from "@/security/cors";

export { markPartnerMessagesRead as POST } from "@/modules/messages/messages.controller";
export const OPTIONS = preflight;
