"use server";

import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess, PartnerDetail, PartnerInvitationLink } from "@reffo/types";
import { createPartnerSchema, uuidSchema } from "@reffo/validation";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";

export async function createPartnerAction(
  organizationId: string,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const id = uuidSchema.safeParse(organizationId);
  const parsed = createPartnerSchema.safeParse(input);
  if (!id.success || !parsed.success)
    return { ok: false, message: "Certaines informations sont invalides." };
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<PartnerDetail>>(
      `organizations/${id.data}/partners`,
      { body: parsed.data },
    );
    revalidatePath(`/o/${id.data}`, "layout");
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function createPartnerInvitationAction(
  organizationId: string,
  partnerId: string,
): Promise<ActionResult<PartnerInvitationLink>> {
  const orgId = uuidSchema.safeParse(organizationId);
  const id = uuidSchema.safeParse(partnerId);
  if (!orgId.success || !id.success)
    return { ok: false, message: "Certaines informations sont invalides." };
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<PartnerInvitationLink>>(
      `organizations/${orgId.data}/partners/${id.data}/invitation`,
    );
    revalidatePath(`/o/${orgId.data}/partners/${id.data}`);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}
