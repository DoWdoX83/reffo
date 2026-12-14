"use server";

import { serverApi } from "@reffo/auth/server";
import {
  clientPaymentSchema,
  updateDealProspectSchema,
  updateDealStageSchema,
  uuidSchema,
  type UpdateDealProspectInput,
} from "@reffo/validation";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";

export async function updateDealStageAction(
  organizationId: string,
  dealId: string,
  stageId: string,
  finalAmountMinor?: number,
): Promise<ActionResult> {
  const orgId = uuidSchema.safeParse(organizationId);
  const id = uuidSchema.safeParse(dealId);
  const parsed = updateDealStageSchema.safeParse({ stageId, finalAmountMinor });
  if (!orgId.success || !id.success) {
    return { ok: false, message: "Certaines informations sont invalides." };
  }
  if (!parsed.success) return toActionError(parsed.error);
  try {
    const api = await serverApi("company");
    await api.patch(`organizations/${orgId.data}/deals/${id.data}/stage`, { body: parsed.data });
    revalidatePath(`/o/${orgId.data}`, "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}

export async function updateDealProspectAction(
  organizationId: string,
  dealId: string,
  input: UpdateDealProspectInput,
): Promise<ActionResult> {
  const orgId = uuidSchema.safeParse(organizationId);
  const id = uuidSchema.safeParse(dealId);
  if (!orgId.success || !id.success) {
    return { ok: false, message: "Certaines informations sont invalides." };
  }
  const parsed = updateDealProspectSchema.safeParse(input);
  if (!parsed.success) return toActionError(parsed.error);
  try {
    const api = await serverApi("company");
    await api.patch(`organizations/${orgId.data}/deals/${id.data}`, {
      body: {
        prospectName: parsed.data.prospectName,
        prospectCompany: parsed.data.prospectCompany ?? "",
        prospectEmail: parsed.data.prospectEmail ?? "",
        prospectPhone: parsed.data.prospectPhone ?? "",
      },
    });
    revalidatePath(`/o/${orgId.data}`, "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}

/** The company received its client's payment: the commission becomes payable. */
export async function markClientPaidAction(
  organizationId: string,
  dealId: string,
  paidOn: string,
): Promise<ActionResult> {
  const orgId = uuidSchema.safeParse(organizationId);
  const id = uuidSchema.safeParse(dealId);
  const parsed = clientPaymentSchema.safeParse({ paidOn });
  if (!orgId.success || !id.success) {
    return { ok: false, message: "Certaines informations sont invalides." };
  }
  if (!parsed.success) return toActionError(parsed.error);
  try {
    const api = await serverApi("company");
    await api.put(`organizations/${orgId.data}/deals/${id.data}/commission/client-payment`, {
      body: parsed.data,
    });
    revalidatePath(`/o/${orgId.data}`, "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}

export async function unmarkClientPaidAction(
  organizationId: string,
  dealId: string,
): Promise<ActionResult> {
  const orgId = uuidSchema.safeParse(organizationId);
  const id = uuidSchema.safeParse(dealId);
  if (!orgId.success || !id.success) {
    return { ok: false, message: "Certaines informations sont invalides." };
  }
  try {
    const api = await serverApi("company");
    await api.delete(`organizations/${orgId.data}/deals/${id.data}/commission/client-payment`);
    revalidatePath(`/o/${orgId.data}`, "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}
