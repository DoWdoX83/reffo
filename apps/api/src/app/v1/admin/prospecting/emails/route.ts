import { preflight } from "@/security/cors";

export { listOutreachEmails as GET } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;
