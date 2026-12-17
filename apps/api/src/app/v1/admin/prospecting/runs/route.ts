import { preflight } from "@/security/cors";

export { listProspectingRuns as GET, runProspectingNow as POST } from "@/modules/prospecting/prospecting.controller";
export const OPTIONS = preflight;

export const runtime = "nodejs";
export const maxDuration = 60;
