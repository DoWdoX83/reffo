"use server";

import { serverApi } from "@reffo/auth/server";
import { updateDealStageSchema, uuidSchema } from "@reffo/validation";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";

export async function updateDealStageAction(
  organizationId: string,
  dealId: string,
  stageId: string,
): Promise<ActionResult> {
  const orgId = uuidSchema.safeParse(organizationId);
  const id = uuidSchema.safeParse(dealId);
  const parsed = updateDealStageSchema.safeParse({ stageId });
  if (!orgId.success || !id.success || !parsed.success)
    return { ok: false, message: "Certaines informations sont invalides." };
  try {
    const api = await serverApi("company");
    await api.patch(`organizations/${orgId.data}/deals/${id.data}/stage`, { body: parsed.data });
    revalidatePath(`/o/${orgId.data}`, "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}
