import { preflight } from "@/security/cors";

export {
  listOrganizations as GET,
  createOrganization as POST,
} from "@/modules/organizations/organizations.controller";
export const OPTIONS = preflight;
