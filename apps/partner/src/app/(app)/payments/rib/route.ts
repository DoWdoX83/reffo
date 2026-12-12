import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess, FileLink } from "@reffo/types";

/** Opens the partner's own RIB document (short-lived signed link). */
export async function GET() {
  try {
    const api = await serverApi("partner");
    const { data } = await api.get<ApiSuccess<FileLink>>("partner/bank-account/document");
    return Response.redirect(data.url, 303);
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
