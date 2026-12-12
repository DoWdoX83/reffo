import { preflight } from "@/security/cors";

export { listPipelineStages as GET } from "@/modules/deals/deals.controller";
export const OPTIONS = preflight;
