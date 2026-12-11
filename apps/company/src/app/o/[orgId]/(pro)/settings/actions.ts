"use server";

import { serverApi } from "@reffo/auth/server";
import { uuidSchema, updateOrganizationSchema } from "@reffo/validation";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";

export async function updateOrganizationAction(
  organizationId: string,
  input: unknown,
): Promise<ActionResult> {
  const id = uuidSchema.safeParse(organizationId);
  const parsed = updateOrganizationSchema.safeParse(input);
  if (!id.success || !parsed.success)
    return { ok: false, message: "Certaines informations sont invalides." };
  try {
    const api = await serverApi("company");
    await api.patch(`organizations/${id.data}`, { body: parsed.data });
    revalidatePath(`/o/${id.data}`, "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}
