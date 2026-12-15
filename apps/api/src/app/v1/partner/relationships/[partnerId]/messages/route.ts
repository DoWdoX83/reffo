import { preflight } from "@/security/cors";

export {
  listPartnerMessages as GET,
  sendPartnerMessage as POST,
} from "@/modules/messages/messages.controller";
export const OPTIONS = preflight;
