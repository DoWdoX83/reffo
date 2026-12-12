"use server";

import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess, PartnerDealDetail } from "@reffo/types";
import { submitPartnerDealSchema, uuidSchema } from "@reffo/validation";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";

const invalid = { ok: false, message: "Certaines informations sont invalides." } as const;

export async function submitDealAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = submitPartnerDealSchema.safeParse(input);
  if (!parsed.success) return invalid;
  try {
    const api = await serverApi("partner");
    const { data } = await api.post<ApiSuccess<PartnerDealDetail>>("partner/deals", {
      body: parsed.data,
    });
    revalidatePath("/", "layout");
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function acceptPendingInvitationAction(invitationId: string): Promise<ActionResult> {
  const id = uuidSchema.safeParse(invitationId);
  if (!id.success) return invalid;
  try {
    const api = await serverApi("partner");
    await api.post(`partner/invitations/${id.data}/accept`);
    revalidatePath("/", "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}

export async function acceptInvitationAction(token: string): Promise<ActionResult> {
  if (!/^[A-Za-z0-9_-]{32,128}$/.test(token)) return invalid;
  try {
    const api = await serverApi("partner");
    await api.post(`invitations/${token}/accept`);
    revalidatePath("/", "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}
