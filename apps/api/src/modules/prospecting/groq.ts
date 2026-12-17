import "server-only";
import type { ProspectingSettings } from "@reffo/types";
import type { z } from "zod";
import { env } from "@/config/env";
import { blockApi, consumeApi, recordTokens, suspendAgent, usageToday } from "./store";

/** Groq cannot be used right now (quota, rate limit, configuration): stop this batch. */
export class GroqUnavailableError extends Error {}
/** The model answered, but not with the expected JSON. */
export class GroqOutputError extends Error {}

const ENDPOINT = "https://api.groq.com/openai/v1/chat/completions";
/** Free-tier ceiling observed on every chat model (requests per day). */
const FREE_TIER_RPD = 100;

export const groqProvider = (model: string) => `groq:${model}`;

function retryAfterMs(res: Response) {
  const header = res.headers.get("retry-after");
  const seconds = header ? Number(header) : NaN;
  return Number.isFinite(seconds) && seconds > 0 ? seconds * 1000 : 60_000;
}

function nextUtcDay() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}

/**
 * One JSON completion on the free tier. The request is reserved against the daily budget
 * before it is sent; 429 answers block the model until Groq's retry delay, without retry.
 */
export async function groqJson<T>(options: {
  model: string;
  system: string;
  user: string;
  schema: z.ZodType<T>;
  settings: ProspectingSettings;
  maxTokens: number;
  temperature: number;
}): Promise<{ data: T; tokens: number }> {
  const key = env().GROQ_API_KEY;
  if (!key) throw new GroqUnavailableError("GROQ_API_KEY manquante");
  const provider = groqProvider(options.model);

  const today = await usageToday(provider);
  if (today.tokens >= options.settings.groqDailyTokenLimit) {
    throw new GroqUnavailableError(`${options.model} : budget de tokens du jour atteint`);
  }
  const budget = await consumeApi(
    provider,
    { day: Math.min(options.settings.groqDailyRequestLimit, FREE_TIER_RPD) },
    null,
  );
  if (budget !== "ok") throw new GroqUnavailableError(`${options.model} : ${budget}`);

  const body: Record<string, unknown> = {
    model: options.model,
    temperature: options.temperature,
    max_completion_tokens: options.maxTokens,
    response_format: { type: "json_object" },
    messages: [
      { role: "system", content: options.system },
      { role: "user", content: options.user },
    ],
  };
  if (options.model.startsWith("openai/gpt-oss")) body.reasoning_effort = "low";

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    throw new GroqUnavailableError(`réseau : ${String((error as Error).message)}`);
  }

  if (res.status === 429) {
    const text = await res.text();
    const daily = /per day|tpd|rpd/i.test(text);
    await blockApi(provider, daily ? nextUtcDay() : new Date(Date.now() + retryAfterMs(res)), `HTTP 429${daily ? " (quota journalier)" : ""}`);
    throw new GroqUnavailableError(`${options.model} : limite de débit atteinte`);
  }
  if (res.status === 401 || res.status === 403) {
    await suspendAgent("Groq : clé API refusée. Vérifiez GROQ_API_KEY.");
    throw new GroqUnavailableError("clé refusée");
  }
  if (res.status === 404 || res.status === 400) {
    const text = await res.text();
    if (/model|decommission/i.test(text)) {
      await suspendAgent(`Groq : le modèle « ${options.model} » n'est plus disponible. Choisissez-en un autre dans la configuration.`);
      throw new GroqUnavailableError("modèle indisponible");
    }
    throw new GroqOutputError(`HTTP ${res.status}`);
  }
  if (!res.ok) throw new GroqUnavailableError(`HTTP ${res.status}`);

  const json = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { total_tokens?: number };
  };
  const tokens = json.usage?.total_tokens ?? 0;
  await recordTokens(provider, tokens);

  // Leave the tokens-per-minute window alone when it is nearly used up.
  const remaining = Number(res.headers.get("x-ratelimit-remaining-tokens") ?? "NaN");
  if (Number.isFinite(remaining) && remaining < 1500) {
    await blockApi(provider, new Date(Date.now() + 60_000), "TPM presque atteint");
  }

  const content = json.choices?.[0]?.message?.content ?? "";
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new GroqOutputError("réponse non JSON");
  }
  const result = options.schema.safeParse(parsed);
  if (!result.success) throw new GroqOutputError(`réponse invalide : ${result.error.issues[0]?.message ?? ""}`);
  return { data: result.data, tokens };
}
