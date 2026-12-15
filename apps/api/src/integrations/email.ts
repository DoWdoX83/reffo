import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { env } from "@/config/env";
import { type EmailContent, renderEmailHtml, renderEmailText } from "@/emails/layout";
import type { Logger } from "@/lib/logger";
export type Email = { to: string; subject: string; content: EmailContent };

let transporter: Transporter | undefined;

function transport(): Transporter | undefined {
  const { SMTP_HOST: host, SMTP_PORT: port, SMTP_USER: user, SMTP_PASSWORD: pass } = env();
  if (!host || !user || !pass) return undefined;
  return (transporter ??= nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  }));
}

/**
 * Sends a transactional e-mail over SMTP, in production only. Returns false when it was
 * not sent (other environments, missing configuration, SMTP error).
 */
export async function sendEmail(email: Email, log: Logger): Promise<boolean> {
  if (env().REFFO_ENV !== "production") {
    log.info("email.skipped", { env: env().REFFO_ENV, subject: email.subject });
    return false;
  }
  const smtp = transport();
  const from = env().EMAIL_FROM;
  if (!smtp || !from) {
    log.warn("email.not_configured");
    return false;
  }
  const links = { website: env().NEXT_PUBLIC_WEBSITE_URL };
  try {
    await smtp.sendMail({
      from,
      to: email.to,
      subject: email.subject,
      text: renderEmailText(email.content, links),
      html: renderEmailHtml(email.content, links),
    });
    return true;
  } catch (error) {
    log.warn("email.failed", { cause: String((error as Error)?.message ?? error) });
    return false;
  }
}
