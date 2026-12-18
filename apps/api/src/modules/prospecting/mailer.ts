import "server-only";
import { randomBytes } from "node:crypto";
import nodemailer, { type SendMailOptions, type Transporter } from "nodemailer";
import MailComposer from "nodemailer/lib/mail-composer";
import { env } from "@/config/env";
import { OUTREACH_LOGO_CID, OUTREACH_LOGO_PNG_BASE64 } from "@/emails/outreach-logo";

export type SendOutcome =
  /** `raw`: the message as sent (same Message-ID), for the copy filed in the Sent folder. */
  | { outcome: "sent"; messageId: string; raw: Buffer | null }
  | { outcome: "failed"; error: string; bounce: boolean; deliverability: boolean; auth: boolean }
  | { outcome: "ambiguous"; messageId: string; error: string };

type SmtpError = Error & { code?: string; command?: string; responseCode?: number; response?: string };

const BEFORE_DATA = /^(CONN|EHLO|HELO|STARTTLS|AUTH|MAIL FROM|RCPT TO)/i;
const DELIVERABILITY = /spam|blacklist|block|reputation|policy|rate limit|too many|abuse|dmarc|spf|dkim/i;

/**
 * Classifies an SMTP failure. "failed" means the server definitely did not accept the
 * message (it can be released from the caps); anything else is "ambiguous": the message may
 * have been accepted and must never be re-sent automatically.
 */
export function classifySmtpError(error: unknown): { kind: "failed" | "ambiguous"; bounce: boolean; deliverability: boolean; auth: boolean; summary: string } {
  const e = (error ?? {}) as SmtpError;
  const command = e.command ?? "";
  const code = e.responseCode;
  const text = `${e.response ?? ""} ${e.message ?? ""}`;
  const summary = `${e.code ?? "ERROR"}${command ? ` ${command}` : ""}${code ? ` ${code}` : ""}: ${(e.response ?? e.message ?? "").slice(0, 300)}`;
  const auth = e.code === "EAUTH" || /^AUTH/i.test(command);
  const deliverability = typeof code === "number" && code >= 400 && DELIVERABILITY.test(text);
  if (auth) return { kind: "failed", bounce: false, deliverability: false, auth, summary };
  // An SMTP reply code means the server answered "no", including at the end of DATA.
  if (typeof code === "number" && code >= 400) {
    const bounce = code >= 500 && /RCPT TO/i.test(command);
    return { kind: "failed", bounce, deliverability, auth, summary };
  }
  // No reply: a failure before DATA cannot have delivered anything.
  if (command && BEFORE_DATA.test(command)) return { kind: "failed", bounce: false, deliverability: false, auth, summary };
  if (["ECONNECTION", "EDNS"].includes(e.code ?? "") && !command) {
    return { kind: "failed", bounce: false, deliverability: false, auth, summary };
  }
  return { kind: "ambiguous", bounce: false, deliverability: false, auth, summary };
}

let transporter: Transporter | undefined;

export function smtpConfigured() {
  const e = env();
  return Boolean(e.SMTP_HOST && e.SMTP_USER && e.SMTP_PASSWORD && (e.SMTP_FROM || e.EMAIL_FROM));
}

function transport() {
  const e = env();
  if (!e.SMTP_HOST || !e.SMTP_USER || !e.SMTP_PASSWORD) throw new Error("SMTP non configuré");
  return (transporter ??= nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_SECURE,
    auth: { user: e.SMTP_USER, pass: e.SMTP_PASSWORD },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  }));
}

const fromAddress = () => env().SMTP_FROM ?? env().EMAIL_FROM ?? "";

function messageIdFor(emailId: string) {
  const domain = /@([^>\s]+)/.exec(fromAddress())?.[1] ?? "reffo.fr";
  return `<${emailId}.${randomBytes(6).toString("hex")}@${domain}>`;
}

/** Verifies the SMTP connection and credentials without sending anything. */
export async function verifySmtp(): Promise<{ ok: boolean; error?: string }> {
  try {
    await transport().verify();
    return { ok: true };
  } catch (error) {
    return { ok: false, error: classifySmtpError(error).summary };
  }
}

async function rawMessage(mail: SendMailOptions) {
  try {
    return await new MailComposer(mail).compile().build();
  } catch {
    return null;
  }
}

/** Prospecting e-mail (text + HTML, inline logo): no tracking pixel, one-click opt-out. */
export async function sendOutreach(message: {
  emailId: string;
  to: string;
  subject: string;
  text: string;
  html?: string;
  unsubscribeUrl: string;
}): Promise<SendOutcome> {
  const messageId = messageIdFor(message.emailId);
  const from = fromAddress();
  const replyTo = /<([^>]+)>/.exec(from)?.[1] ?? from;
  const mail: SendMailOptions = {
    from,
    to: message.to,
    replyTo,
    subject: message.subject,
    text: message.text,
    html: message.html,
    attachments: message.html?.includes(`cid:${OUTREACH_LOGO_CID}`)
      ? [
          {
            filename: "reffo.png",
            content: Buffer.from(OUTREACH_LOGO_PNG_BASE64, "base64"),
            contentType: "image/png",
            cid: OUTREACH_LOGO_CID,
            contentDisposition: "inline",
          },
        ]
      : undefined,
    messageId,
    headers: {
      "List-Unsubscribe": `<${message.unsubscribeUrl}>, <mailto:${replyTo}?subject=STOP>`,
      "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
    },
  };
  try {
    const info = await transport().sendMail(mail);
    if (info.rejected?.length) {
      return { outcome: "failed", error: `rejected: ${String(info.response ?? "")}`.slice(0, 300), bounce: true, deliverability: false, auth: false };
    }
    return { outcome: "sent", messageId, raw: await rawMessage(mail) };
  } catch (error) {
    const c = classifySmtpError(error);
    return c.kind === "failed"
      ? { outcome: "failed", error: c.summary, bounce: c.bounce, deliverability: c.deliverability, auth: c.auth }
      : { outcome: "ambiguous", messageId, error: c.summary };
  }
}
