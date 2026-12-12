"use server";

import { serverApi } from "@reffo/auth/server";
import type {
  ApiSuccess,
  BillingRedirect,
  CommissionPayoutMode,
  CommissionRule,
} from "@reffo/types";
import {
  commissionCollectionDaySchema,
  commissionPayoutModeSchema,
  commissionRuleSchema,
  uuidSchema,
} from "@reffo/validation";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";

function rulesPath(organizationId: string) {
  return `organizations/${organizationId}/commission-rules`;
}

export async function saveCommissionRuleAction(
  organizationId: string,
  ruleId: string | null,
  input: unknown,
): Promise<ActionResult<CommissionRule>> {
  const orgId = uuidSchema.safeParse(organizationId);
  const id = ruleId === null ? null : uuidSchema.safeParse(ruleId);
  const parsed = commissionRuleSchema.safeParse(input);
  if (!orgId.success || (id && !id.success)) {
    return { ok: false, message: "Certaines informations sont invalides." };
  }
  if (!parsed.success) {
    return toActionError(parsed.error);
  }
  try {
    const api = await serverApi("company");
    const path = rulesPath(orgId.data);
    const { data } = id
      ? await api.patch<ApiSuccess<CommissionRule>>(`${path}/${id.data}`, { body: parsed.data })
      : await api.post<ApiSuccess<CommissionRule>>(path, { body: parsed.data });
    revalidatePath(`/o/${orgId.data}/commissions`);
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

export async function setPayoutModeAction(
  organizationId: string,
  mode: CommissionPayoutMode,
  terms?: { termsVersion: string; collectionDay: number },
): Promise<ActionResult> {
  const orgId = uuidSchema.safeParse(organizationId);
  const parsed = commissionPayoutModeSchema.safeParse({ mode, ...terms });
  if (!orgId.success) return { ok: false, message: "Certaines informations sont invalides." };
  if (!parsed.success) return toActionError(parsed.error);
  try {
    const api = await serverApi("company");
    await api.put(`organizations/${orgId.data}/commission-payout-mode`, { body: parsed.data });
    revalidatePath(`/o/${orgId.data}`, "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}

export async function archiveCommissionRuleAction(
  organizationId: string,
  ruleId: string,
): Promise<ActionResult<null>> {
  const orgId = uuidSchema.safeParse(organizationId);
  const id = uuidSchema.safeParse(ruleId);
  if (!orgId.success || !id.success) {
    return { ok: false, message: "Certaines informations sont invalides." };
  }
  try {
    const api = await serverApi("company");
    await api.delete(`${rulesPath(orgId.data)}/${id.data}`);
    revalidatePath(`/o/${orgId.data}/commissions`);
    return { ok: true, data: null };
  } catch (error) {
    return toActionError(error);
  }
}

/** Stripe Checkout to sign (or replace) the SEPA mandate for monthly commission debits. */
export async function startCommissionMandateAction(
  organizationId: string,
): Promise<ActionResult<BillingRedirect>> {
  const orgId = uuidSchema.safeParse(organizationId);
  if (!orgId.success) return { ok: false, message: "Certaines informations sont invalides." };
  try {
    const api = await serverApi("company");
    const { data } = await api.post<ApiSuccess<BillingRedirect>>(
      `organizations/${orgId.data}/commission-mandate`,
    );
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

export async function setCollectionDayAction(
  organizationId: string,
  day: number,
): Promise<ActionResult> {
  const orgId = uuidSchema.safeParse(organizationId);
  const parsed = commissionCollectionDaySchema.safeParse({ day });
  if (!orgId.success) return { ok: false, message: "Certaines informations sont invalides." };
  if (!parsed.success) return toActionError(parsed.error);
  try {
    const api = await serverApi("company");
    await api.put(`organizations/${orgId.data}/commission-collection-day`, { body: parsed.data });
    revalidatePath(`/o/${orgId.data}`, "layout");
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionError(error);
  }
}
