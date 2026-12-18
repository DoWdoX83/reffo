import "server-only";
import { ImapFlow } from "imapflow";
import { env } from "@/config/env";
import type { Logger } from "@/lib/logger";

export type InboxMessage = {
  uid: number;
  from: string | null;
  subject: string;
  inReplyTo: string | null;
  references: string[];
  date: Date | null;
  kind: "reply" | "bounce" | "unsubscribe";
  /** Message-IDs and addresses quoted in a bounce report. */
  bounced: { messageIds: string[]; recipients: string[] };
};

export const imapConfigured = () => {
  const e = env();
  return Boolean(e.IMAP_HOST && e.IMAP_USER && e.IMAP_PASSWORD);
};

const BOUNCE_SENDER = /mailer-daemon|postmaster|mail delivery/i;
const BOUNCE_SUBJECT = /undeliver|delivery status|non remis|non distribu|failure notice|returned mail|delivery failure|échec de (la )?remise/i;
const STOP_WORDS = /\bstop\b|d[ée]sinscri|ne (plus|pas) (me )?(contacter|recevoir|écrire|ecrire)|retirez|supprimez mes|unsubscribe/i;

export function classifyMessage(input: { from: string | null; subject: string; text: string }): InboxMessage["kind"] {
  if (BOUNCE_SENDER.test(input.from ?? "") || BOUNCE_SUBJECT.test(input.subject)) return "bounce";
  if (STOP_WORDS.test(input.subject) || STOP_WORDS.test(input.text.slice(0, 600))) return "unsubscribe";
  return "reply";
}

export function parseBounce(source: string) {
  const messageIds = [...new Set(source.match(/<[^<>\s@]+@[^<>\s]+>/g) ?? [])];
  const recipients = [
    ...new Set(
      [...source.matchAll(/(?:Final|Original)-Recipient:\s*(?:rfc822;)?\s*<?([^\s<>;]+@[^\s<>;]+)>?/gi)].map((m) =>
        m[1]!.toLowerCase(),
      ),
    ),
  ];
  return { messageIds, recipients };
}

function imapClient() {
  const e = env();
  return new ImapFlow({
    host: e.IMAP_HOST!,
    port: e.IMAP_PORT,
    secure: e.IMAP_SECURE,
    auth: { user: e.IMAP_USER!, pass: e.IMAP_PASSWORD! },
    logger: false,
    socketTimeout: 20_000,
  });
}

const SENT_NAMES = /^(inbox[./])?(sent|sent items|sent messages|envoy[ée]s|[ée]l[ée]ments envoy[ée]s)$/i;

/**
 * Files a copy of a sent message in the mailbox's Sent folder (marked as read), so the
 * conversation shows up in the mail client. Best effort: never affects the sending outcome.
 */
export async function copyToSent(raw: Buffer, log: Logger) {
  if (!imapConfigured()) return;
  const client = imapClient();
  try {
    await client.connect();
    const folders = await client.list();
    const sent = folders.find((f) => f.specialUse === "\\Sent") ?? folders.find((f) => SENT_NAMES.test(f.path));
    if (!sent) {
      log.warn("prospecting.sent_folder_missing", { folders: folders.length });
      return;
    }
    await client.append(sent.path, raw, ["\\Seen"], new Date());
  } catch (error) {
    log.warn("prospecting.sent_copy_failed", { error: error instanceof Error ? error.message : String(error) });
  } finally {
    await client.logout().catch(() => undefined);
  }
}

/**
 * Reads new messages since `sinceUid` in read-only mode (EXAMINE): nothing is flagged,
 * moved or deleted, and nothing is ever answered.
 */
export async function readInbox(sinceUid: number, since: Date, log: Logger, maxMessages = 50) {
  const client = imapClient();
  const messages: InboxMessage[] = [];
  let lastUid = sinceUid;
  await client.connect();
  try {
    const mailbox = await client.mailboxOpen("INBOX", { readOnly: true });
    const range = sinceUid > 0 ? `${sinceUid + 1}:*` : undefined;
    const search = range ? { uid: range } : { since };
    const uids = ((await client.search(search, { uid: true })) || []).filter((u) => u > sinceUid).slice(-maxMessages);
    for (const uid of uids) {
      const msg = await client.fetchOne(String(uid), { envelope: true, headers: ["references", "in-reply-to"], source: { maxLength: 60_000 } }, { uid: true });
      if (!msg) continue;
      lastUid = Math.max(lastUid, uid);
      const env_ = msg.envelope;
      const from = env_?.from?.[0]?.address?.toLowerCase() ?? null;
      const subject = env_?.subject ?? "";
      const source = msg.source ? msg.source.toString("utf8") : "";
      const headers = msg.headers ? msg.headers.toString("utf8") : "";
      const references = (headers.match(/<[^<>\s]+>/g) ?? []).slice(0, 20);
      const bodyStart = source.split(/\r?\n\r?\n/).slice(1).join("\n");
      const kind = classifyMessage({ from, subject, text: bodyStart });
      messages.push({
        uid,
        from,
        subject,
        inReplyTo: env_?.inReplyTo ?? null,
        references,
        date: env_?.date ? new Date(env_.date) : null,
        kind,
        bounced: kind === "bounce" ? parseBounce(source) : { messageIds: [], recipients: [] },
      });
    }
    log.info("prospecting.inbox_read", { count: messages.length, exists: mailbox.exists });
  } finally {
    await client.logout().catch(() => undefined);
  }
  return { messages, lastUid };
}
