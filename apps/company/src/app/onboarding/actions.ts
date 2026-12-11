"use server";

import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess, OrganizationDetail } from "@reffo/types";
import { createOrganizationSchema } from "@reffo/validation";
import { toActionError, type ActionResult } from "@/lib/action-result";

export async function createOrganizationAction(
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const parsed = createOrganizationSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: "Certaines informations sont invalides." };
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<OrganizationDetail>>("organizations", {
      body: parsed.data,
    });
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return toActionError(error);
  }
}
