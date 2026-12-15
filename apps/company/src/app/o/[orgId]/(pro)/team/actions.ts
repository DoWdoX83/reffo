"use server";

import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess, MemberInvitationSent } from "@reffo/types";
import { inviteMemberSchema, uuidSchema } from "@reffo/validation";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";

const invalid = { ok: false, message: "Certaines informations sont invalides." } as const;

export async function inviteMemberAction(
  organizationId: string,
  input: unknown,
): Promise<ActionResult<MemberInvitationSent>> {
  const orgId = uuidSchema.safeParse(organizationId);
  const parsed = inviteMemberSchema.safeParse(input);
  if (!orgId.success || !parsed.success) return invalid;
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<MemberInvitationSent>>(
      `organizations/${orgId.data}/members/invitations`,
      { body: parsed.data },
    );
    revalidatePath(`/o/${orgId.data}/team`);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

export async function revokeMemberInvitationAction(
  organizationId: string,
  invitationId: string,
): Promise<ActionResult<null>> {
  const orgId = uuidSchema.safeParse(organizationId);
  const id = uuidSchema.safeParse(invitationId);
  if (!orgId.success || !id.success) return invalid;
  try {
    const api = await serverApi("company");
    await api.delete(`organizations/${orgId.data}/members/invitations/${id.data}`);
    revalidatePath(`/o/${orgId.data}/team`);
    return { ok: true, data: null };
  } catch (error) {
    return toActionError(error);
  }
}

export async function removeMemberAction(
  organizationId: string,
  memberId: string,
): Promise<ActionResult<null>> {
  const orgId = uuidSchema.safeParse(organizationId);
  const id = uuidSchema.safeParse(memberId);
  if (!orgId.success || !id.success) return invalid;
  try {
    const api = await serverApi("company");
    await api.delete(`organizations/${orgId.data}/members/${id.data}`);
    revalidatePath(`/o/${orgId.data}`, "layout");
    return { ok: true, data: null };
  } catch (error) {
    return toActionError(error);
  }
}
