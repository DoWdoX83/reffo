"use server";

import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess, CrmDelivery, CrmIntegration } from "@reffo/types";
import { crmIntegrationSchema, uuidSchema } from "@reffo/validation";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";

function integrationPath(organizationId: string) {
  return `organizations/${organizationId}/crm-integration`;
}

export async function saveCrmIntegrationAction(
  organizationId: string,
  input: unknown,
): Promise<ActionResult<CrmIntegration>> {
  const orgId = uuidSchema.safeParse(organizationId);
  if (!orgId.success) return { ok: false, message: "Organisation invalide." };
  const parsed = crmIntegrationSchema.safeParse(input);
  if (!parsed.success) return toActionError(parsed.error);
  try {
    const api = await serverApi("company");
    const { data } = await api.put<ApiSuccess<CrmIntegration>>(integrationPath(orgId.data), {
      body: parsed.data,
    });
    revalidatePath(`/o/${orgId.data}/integrations`);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deleteCrmIntegrationAction(organizationId: string): Promise<ActionResult> {
  const orgId = uuidSchema.safeParse(organizationId);
  if (!orgId.success) return { ok: false, message: "Organisation invalide." };
  try {
    const api = await serverApi("company");
    await api.delete(integrationPath(orgId.data));
    revalidatePath(`/o/${orgId.data}/integrations`);
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}

export async function testCrmIntegrationAction(
  organizationId: string,
): Promise<ActionResult<CrmDelivery>> {
  const orgId = uuidSchema.safeParse(organizationId);
  if (!orgId.success) return { ok: false, message: "Organisation invalide." };
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<CrmDelivery>>(`${integrationPath(orgId.data)}/test`);
    revalidatePath(`/o/${orgId.data}/integrations`);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

export async function retryCrmDeliveryAction(
  organizationId: string,
  deliveryId: string,
): Promise<ActionResult<CrmDelivery>> {
  const orgId = uuidSchema.safeParse(organizationId);
  const id = uuidSchema.safeParse(deliveryId);
  if (!orgId.success || !id.success) return { ok: false, message: "Envoi introuvable." };
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<CrmDelivery>>(
      `${integrationPath(orgId.data)}/deliveries/${id.data}/retry`,
    );
    revalidatePath(`/o/${orgId.data}/integrations`);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}
