"use server";

import type { SendResult } from "@reffo/auth/messages";
import { serverApi } from "@reffo/auth/server";
import type { ApiSuccess, Message, MessagesPage } from "@reffo/types";
import { sendMessageSchema, uuidSchema } from "@reffo/validation";
import { toActionError } from "./action-result";

function threadPath(partnerId: string) {
  return `partner/relationships/${uuidSchema.parse(partnerId)}/messages`;
}

export async function sendMessageAction(partnerId: string, body: string): Promise<SendResult> {
  const parsed = sendMessageSchema.safeParse({ body });
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "" };
  try {
    const api = await serverApi("partner");
    const { data } = await api.post<ApiSuccess<Message>>(threadPath(partnerId), {
      body: parsed.data,
    });
    return { ok: true, message: data };
  } catch (error) {
    const result = await toActionError(error);
    return { ok: false, error: result.ok ? "" : result.message };
  }
}

export async function loadOlderMessagesAction(
  partnerId: string,
  before: string,
): Promise<MessagesPage | null> {
  try {
    const api = await serverApi("partner");
    const { data } = await api.get<ApiSuccess<MessagesPage>>(threadPath(partnerId), {
      query: { before },
    });
    return data;
  } catch {
    return null;
  }
}

export async function markMessagesReadAction(partnerId: string) {
  const api = await serverApi("partner");
  await api.post(`${threadPath(partnerId)}/read`);
}
