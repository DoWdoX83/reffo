import { preflight } from "@/security/cors";

export { markCompanyMessagesRead as POST } from "@/modules/messages/messages.controller";
export const OPTIONS = preflight;
