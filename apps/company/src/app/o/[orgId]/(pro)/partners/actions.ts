"use server";

import { serverApi } from "@reffo/auth/server";
import type {
  ApiSuccess,
  PartnerContract,
  PartnerDetail,
  PartnerInvitationLink,
  SignatureChallenge,
} from "@reffo/types";
import {
  createContractSchema,
  createPartnerSchema,
  signContractSchema,
  uuidSchema,
} from "@reffo/validation";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { signerHeaders } from "@/lib/signer-headers";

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

function ids(organizationId: string, partnerId: string) {
  const orgId = uuidSchema.safeParse(organizationId);
  const id = uuidSchema.safeParse(partnerId);
  return orgId.success && id.success ? { orgId: orgId.data, partnerId: id.data } : null;
}

export async function createContractAction(
  organizationId: string,
  partnerId: string,
  commissionRuleId: string,
): Promise<ActionResult<PartnerContract>> {
  const target = ids(organizationId, partnerId);
  const parsed = createContractSchema.safeParse({ commissionRuleId });
  if (!target || !parsed.success)
    return { ok: false, message: "Choisissez une règle de commission." };
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<PartnerContract>>(
      `organizations/${target.orgId}/partners/${target.partnerId}/contract`,
      { body: parsed.data },
    );
    revalidatePath(`/o/${target.orgId}/partners/${target.partnerId}`);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

export async function contractChallengeAction(
  organizationId: string,
  partnerId: string,
): Promise<ActionResult<SignatureChallenge>> {
  const target = ids(organizationId, partnerId);
  if (!target) return { ok: false, message: "Certaines informations sont invalides." };
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<SignatureChallenge>>(
      `organizations/${target.orgId}/partners/${target.partnerId}/contract/challenge`,
    );
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

export async function signContractAction(
  organizationId: string,
  partnerId: string,
  code: string,
): Promise<ActionResult<PartnerContract>> {
  const target = ids(organizationId, partnerId);
  const parsed = signContractSchema.safeParse({ code, consent: true });
  if (!target || !parsed.success) return { ok: false, message: "Le code contient 6 chiffres." };
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<PartnerContract>>(
      `organizations/${target.orgId}/partners/${target.partnerId}/contract/sign`,
      { body: parsed.data, headers: await signerHeaders() },
    );
    revalidatePath(`/o/${target.orgId}/partners/${target.partnerId}`);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

export async function deletePartnerAction(
  organizationId: string,
  partnerId: string,
): Promise<ActionResult<null>> {
  const target = ids(organizationId, partnerId);
  if (!target) return { ok: false, message: "Certaines informations sont invalides." };
  try {
    const api = await serverApi("company");
    await api.delete(`organizations/${target.orgId}/partners/${target.partnerId}`);
    revalidatePath(`/o/${target.orgId}`, "layout");
    return { ok: true, data: null };
  } catch (error) {
    return toActionError(error);
  }
}
