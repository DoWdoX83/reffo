"use server";

import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess, ProspectingCampaign } from "@reffo/types";
import {
  outreachEmailDecisionSchema,
  outreachEmailUpdateSchema,
  prospectReviewSchema,
  prospectingCampaignSchema,
  prospectingCampaignTransitionSchema,
  prospectingCampaignUpdateSchema,
  prospectingPromptResetSchema,
  prospectingPromptSchema,
  prospectingSettingsSchema,
  prospectingSmtpTestSchema,
  prospectingSuppressionSchema,
  uuidSchema,
} from "@reffo/validation";
import { revalidatePath } from "next/cache";
import type { z } from "zod";
import { toActionError, type ActionResult } from "./action-result";

const PATH = "/prospecting";
const invalid: ActionResult<never> = { ok: false, message: "Certaines informations sont invalides." };

async function call<T = undefined>(fn: () => Promise<T>): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    revalidatePath(PATH, "layout");
    return { ok: true, data };
  } catch (error) {
    return toActionError(error);
  }
}

function parse<S extends z.ZodType>(schema: S, input: unknown) {
  return schema.safeParse(input) as z.ZodSafeParseResult<z.infer<S>>;
}

const api = () => serverApi("admin");

export async function runProspectingNowAction() {
  return call(async () => {
    const { data } = await (await api()).post<
      ApiSuccess<{ status?: string; skipped?: string; error?: string | null; summary?: Record<string, unknown> }>
    >(
      "admin/prospecting/runs",
    );
    return data;
  });
}

export async function updateProspectingSettingsAction(input: unknown) {
  const parsed = parse(prospectingSettingsSchema, input);
  if (!parsed.success) return toActionError(parsed.error);
  return call(async () => void (await (await api()).put("admin/prospecting/settings", { body: parsed.data })));
}

export async function saveProspectingPromptAction(input: unknown) {
  const parsed = parse(prospectingPromptSchema, input);
  if (!parsed.success) return toActionError(parsed.error);
  return call(async () => void (await (await api()).post("admin/prospecting/prompts", { body: parsed.data })));
}

export async function resetProspectingPromptAction(input: unknown) {
  const parsed = parse(prospectingPromptResetSchema, input);
  if (!parsed.success) return invalid;
  return call(async () => void (await (await api()).post("admin/prospecting/prompts/reset", { body: parsed.data })));
}

export async function testProspectingSmtpAction(input: unknown) {
  const parsed = parse(prospectingSmtpTestSchema, input);
  if (!parsed.success) return invalid;
  return call(async () => {
    const { data } = await (await api()).post<ApiSuccess<{ ok: boolean; sent: boolean; error?: string }>>(
      "admin/prospecting/smtp-test",
      { body: parsed.data },
    );
    return data;
  });
}

export async function addProspectingSuppressionAction(input: unknown) {
  const parsed = parse(prospectingSuppressionSchema, input);
  if (!parsed.success) return toActionError(parsed.error);
  return call(async () => void (await (await api()).post("admin/prospecting/suppressions", { body: parsed.data })));
}

export async function reviewProspectAction(companyId: string, input: unknown) {
  const id = uuidSchema.safeParse(companyId);
  const parsed = parse(prospectReviewSchema, input);
  if (!id.success || !parsed.success) return invalid;
  return call(async () =>
    void (await (await api()).post(`admin/prospecting/companies/${id.data}/review`, { body: parsed.data })),
  );
}

export async function eraseProspectAction(companyId: string) {
  const id = uuidSchema.safeParse(companyId);
  if (!id.success) return invalid;
  return call(async () => void (await (await api()).delete(`admin/prospecting/companies/${id.data}`)));
}

export async function updateOutreachEmailAction(emailId: string, input: unknown) {
  const id = uuidSchema.safeParse(emailId);
  const parsed = parse(outreachEmailUpdateSchema, input);
  if (!id.success) return invalid;
  if (!parsed.success) return toActionError(parsed.error);
  return call(async () =>
    void (await (await api()).patch(`admin/prospecting/emails/${id.data}`, { body: parsed.data })),
  );
}

export async function decideOutreachEmailAction(emailId: string, input: unknown) {
  const id = uuidSchema.safeParse(emailId);
  const parsed = parse(outreachEmailDecisionSchema, input);
  if (!id.success || !parsed.success) return invalid;
  return call(async () =>
    void (await (await api()).post(`admin/prospecting/emails/${id.data}/decision`, { body: parsed.data })),
  );
}

export async function createProspectingCampaignAction(input: unknown) {
  const parsed = parse(prospectingCampaignSchema, input);
  if (!parsed.success) return toActionError(parsed.error);
  return call(async () => {
    const { data } = await (await api()).post<ApiSuccess<ProspectingCampaign>>("admin/prospecting/campaigns", {
      body: parsed.data,
    });
    return data;
  });
}

export async function updateProspectingCampaignAction(campaignId: string, input: unknown) {
  const id = uuidSchema.safeParse(campaignId);
  const parsed = parse(prospectingCampaignUpdateSchema, input);
  if (!id.success) return invalid;
  if (!parsed.success) return toActionError(parsed.error);
  return call(async () =>
    void (await (await api()).patch(`admin/prospecting/campaigns/${id.data}`, { body: parsed.data })),
  );
}

export async function transitionProspectingCampaignAction(campaignId: string, input: unknown) {
  const id = uuidSchema.safeParse(campaignId);
  const parsed = parse(prospectingCampaignTransitionSchema, input);
  if (!id.success || !parsed.success) return invalid;
  return call(async () =>
    void (await (await api()).post(`admin/prospecting/campaigns/${id.data}/transition`, { body: parsed.data })),
  );
}
