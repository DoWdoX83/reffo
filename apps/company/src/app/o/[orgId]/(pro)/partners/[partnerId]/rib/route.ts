import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess, FileLink } from "@reffo/types";
import { uuidSchema } from "@reffo/validation";

/** Opens a partner's RIB document (short-lived signed link). */
export async function GET(
  _request: Request,
  ctx: RouteContext<"/o/[orgId]/partners/[partnerId]/rib">,
) {
  const { orgId, partnerId } = await ctx.params;
  if (!uuidSchema.safeParse(orgId).success || !uuidSchema.safeParse(partnerId).success) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const api = await serverApi("company");
    const { data } = await api.get<ApiSuccess<FileLink>>(
      `organizations/${orgId}/partners/${partnerId}/bank-account/document`,
    );
    return Response.redirect(data.url, 303);
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
