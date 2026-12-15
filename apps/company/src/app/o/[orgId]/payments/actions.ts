"use server";

import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess, CommissionStatement } from "@reffo/types";
import { payCommissionStatementSchema, uuidSchema } from "@reffo/validation";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";

/** Off-platform: marks a partner's month of commissions as paid. */
export async function payCommissionStatementAction(
  organizationId: string,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const orgId = uuidSchema.safeParse(organizationId);
  const parsed = payCommissionStatementSchema.safeParse(input);
  if (!orgId.success) return { ok: false, message: "Certaines informations sont invalides." };
  if (!parsed.success) return toActionError(parsed.error);
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<CommissionStatement>>(
      `organizations/${orgId.data}/commission-statements`,
      { body: parsed.data },
    );
    revalidatePath(`/o/${orgId.data}`, "layout");
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return toActionError(error);
  }
}
