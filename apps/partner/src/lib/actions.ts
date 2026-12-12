"use server";

import { serverApi } from "@reffo/auth/server";
import type {
  ApiSuccess,
  PartnerDealDetail,
  PayoutRedirect,
  SignatureChallenge,
} from "@reffo/types";
import { signContractSchema, submitPartnerDealSchema, uuidSchema } from "@reffo/validation";
import { revalidatePath } from "next/cache";
import { toActionError, type ActionResult } from "@/lib/action-result";
import { signerHeaders } from "@/lib/signer-headers";

const invalid = { ok: false, message: "Certaines informations sont invalides." } as const;

export async function submitDealAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  const parsed = submitPartnerDealSchema.safeParse(input);
  if (!parsed.success) return invalid;
  try {
    const api = await serverApi("partner");
    const { data } = await api.post<ApiSuccess<PartnerDealDetail>>("partner/deals", {
      body: parsed.data,
    });
    revalidatePath("/", "layout");
    return { ok: true, data: { id: data.id } };
  } catch (error) {
    return toActionError(error);
  }
}

export async function contractChallengeAction(
  invitationId: string,
): Promise<ActionResult<SignatureChallenge>> {
  const id = uuidSchema.safeParse(invitationId);
  if (!id.success) return invalid;
  try {
    const api = await serverApi("partner");
    const { data } = await api.post<ApiSuccess<SignatureChallenge>>(
      `partner/invitations/${id.data}/contract/challenge`,
    );
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

/** Signs the contract (AES, e-mail code) and joins the company in one step. */
export async function signAndJoinAction(
  invitationId: string,
  code: string,
): Promise<ActionResult<{ partnerId: string }>> {
  const id = uuidSchema.safeParse(invitationId);
  const parsed = signContractSchema.safeParse({ code, consent: true });
  if (!id.success) return invalid;
  if (!parsed.success) return { ok: false, message: "Le code contient 6 chiffres." };
  try {
    const api = await serverApi("partner");
    const { data } = await api.post<ApiSuccess<{ partnerId: string }>>(
      `partner/invitations/${id.data}/contract/sign`,
      { body: parsed.data, headers: await signerHeaders() },
    );
    revalidatePath("/", "layout");
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

/** Returns a Stripe URL (onboarding or Express dashboard) for the browser to open. */
export async function payoutRedirectAction(
  kind: "onboarding" | "dashboard",
  returnToPartnerId?: string,
): Promise<ActionResult<PayoutRedirect>> {
  if (kind !== "onboarding" && kind !== "dashboard") return invalid;
  const returnTo =
    returnToPartnerId === undefined ? undefined : uuidSchema.safeParse(returnToPartnerId);
  if (returnTo && !returnTo.success) return invalid;
  try {
    const api = await serverApi("partner");
    const { data } = await api.post<ApiSuccess<PayoutRedirect>>(`partner/payout-account/${kind}`, {
      query: kind === "onboarding" && returnTo ? { company: returnTo.data } : undefined,
    });
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}
