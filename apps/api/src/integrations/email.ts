import "server-only";
import { env } from "@/config/env";
import type { Logger } from "@/lib/logger";

export type Email = { to: string; subject: string; text: string; html: string };

/** Sends a transactional e-mail through Resend. Returns false when it could not be sent. */
export async function sendEmail(email: Email, log: Logger): Promise<boolean> {
  const { RESEND_API_KEY: key, EMAIL_FROM: from } = env();
  if (!key || !from) {
    log.warn("email.not_configured");
    return false;
  }
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [email.to],
        subject: email.subject,
        text: email.text,
        html: email.html,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      log.warn("email.failed", { status: response.status });
      return false;
    }
    return true;
  } catch (error) {
    log.warn("email.failed", { cause: String((error as Error)?.message ?? error) });
    return false;
  }
}

export function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
