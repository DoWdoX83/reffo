import { preflight } from "@/security/cors";

export {
  listCompanyMessages as GET,
  sendCompanyMessage as POST,
} from "@/modules/messages/messages.controller";
export const OPTIONS = preflight;
