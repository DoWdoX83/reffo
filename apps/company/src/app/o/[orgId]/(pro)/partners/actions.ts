"use server";

import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess, PartnerDetail } from "@reffo/types";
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
