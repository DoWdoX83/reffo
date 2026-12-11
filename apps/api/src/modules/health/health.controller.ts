import "server-only";
import { createAuthVerifierClient } from "@reffo/database";
import { databaseConfig } from "@/config/env";
import { publicRoute } from "@/lib/http/route";

/**
 * Liveness + dependency check. Exposes no version, configuration or internal detail.
 * The database probe reads the public plan catalog through the anonymous role,
 * which has no table privilege: a "permission denied" answer proves connectivity.
 */
export const getHealth = publicRoute(async () => {
  let database: "ok" | "unavailable" = "ok";
  try {
    const client = createAuthVerifierClient(databaseConfig());
    const { error } = await client.from("plans").select("id").limit(1);
    if (error && error.code !== "42501") database = "unavailable";
  } catch {
    database = "unavailable";
  }
  const healthy = database === "ok";
  return {
    status: healthy ? 200 : 503,
    body: { data: { status: healthy ? "ok" : "degraded", database }, meta: {} },
  };
});
