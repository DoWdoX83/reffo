import { preflight } from "@/security/cors";

export {
  getOrganization as GET,
  updateOrganization as PATCH,
} from "@/modules/organizations/organizations.controller";
export const OPTIONS = preflight;
