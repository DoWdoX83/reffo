"use server";

import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess } from "@reffo/types";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";

export async function acceptInvitationAction(
  token: string,
): Promise<ActionResult<{ organizationId: string }>> {
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) {
    return { ok: false, message: "Ce lien d'invitation n'est pas valide." };
  }
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<{ organizationId: string }>>(
      `invitations/${encodeURIComponent(token)}/accept`,
    );
    revalidatePath("/", "layout");
    return { ok: true, data: { organizationId: data.organizationId } };
  } catch (error) {
    return toActionError(error);
  }
}
