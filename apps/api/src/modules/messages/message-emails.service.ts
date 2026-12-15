import "server-only";
import { createServiceClient, type DbClient } from "@reffo/database";
import { databaseConfig, env } from "@/config/env";
import { type Email, sendEmail } from "@/integrations/email";
import type { Logger } from "@/lib/logger";

/**
 * Hourly reminder (pg_cron → API): owners are e-mailed about partner messages left
 * unread for an hour, once per conversation until they read it.
 */

let client: DbClient | undefined;
const service = () => (client ??= createServiceClient(databaseConfig()));

type Conversation = {
  partnerId: string;
  partnerName: string;
  unread: number;
  lastAuthor: string;
  lastBody: string;
};

type Digest = {
  userId: string;
  email: string;
  fullName: string | null;
  organizationId: string;
  organizationName: string;
  conversations: Conversation[];
};

const excerpt = (body: string) => {
  const flat = body.replace(/\s+/g, " ").trim();
  return flat.length > 200 ? `${flat.slice(0, 199)}…` : flat;
};

const plural = (count: number, one: string, other: string) => `${count} ${count > 1 ? other : one}`;

function digestEmail(digest: Digest): Email {
  const base = `${env().NEXT_PUBLIC_COMPANY_APP_URL}/o/${digest.organizationId}/messages`;
  const single = digest.conversations.length === 1 ? digest.conversations[0] : undefined;
  const link = single ? `${base}/${single.partnerId}` : base;
  const total = digest.conversations.reduce((sum, c) => sum + c.unread, 0);
  const greeting = digest.fullName ? `Bonjour ${digest.fullName.split(" ")[0]},` : "Bonjour,";
  const subject = single
    ? `${single.partnerName} vous a écrit sur Reffo`
    : `${plural(total, "nouveau message", "nouveaux messages")} de vos apporteurs sur Reffo`;
  const intro = `Vous avez ${plural(total, "message non lu", "messages non lus")} dans l'espace ${digest.organizationName}.`;

  return {
    to: digest.email,
    subject,
    content: {
      preheader: single ? `${single.lastAuthor} : ${excerpt(single.lastBody)}` : intro,
      title: single ? `${single.partnerName} vous a écrit` : "Vos apporteurs vous ont écrit",
      paragraphs: [greeting, intro],
      items: digest.conversations.map((c) => ({
        title: c.partnerName,
        meta: plural(c.unread, "message", "messages"),
        body: `${c.lastAuthor} : « ${excerpt(c.lastBody)} »`,
      })),
      action: { label: single ? "Répondre" : "Voir mes messages", url: link },
      note: "Aucun autre rappel ne sera envoyé pour ces conversations tant que vous ne les aurez pas lues.",
      reason: `Vous recevez cet e-mail car vous êtes propriétaire de l'espace ${digest.organizationName} sur Reffo.`,
    },
  };
}

export const messageEmailsService = {
  async run(log: Logger) {
    const summary = { sent: 0, failed: 0 };
    if (env().REFFO_ENV !== "production") return { ...summary, skipped: true };
    const { data, error } = await service().rpc("pending_message_emails");
    if (error) throw error;

    const digests = new Map<string, Digest>();
    for (const row of data ?? []) {
      const key = `${row.user_id}:${row.organization_id}`;
      const digest = digests.get(key) ?? {
        userId: row.user_id,
        email: row.email,
        fullName: row.full_name,
        organizationId: row.organization_id,
        organizationName: row.organization_name,
        conversations: [],
      };
      digest.conversations.push({
        partnerId: row.partner_id,
        partnerName: row.partner_name,
        unread: row.unread,
        lastAuthor: row.last_author,
        lastBody: row.last_body,
      });
      digests.set(key, digest);
    }

    for (const digest of digests.values()) {
      const sent = await sendEmail(digestEmail(digest), log);
      if (!sent) {
        summary.failed += 1;
        continue;
      }
      const recorded = await service().rpc("record_message_emails", {
        p_user_id: digest.userId,
        p_partner_ids: digest.conversations.map((c) => c.partnerId),
      });
      if (recorded.error) {
        log.error("message_emails.record_failed", {
          userId: digest.userId,
          cause: recorded.error.message,
        });
      }
      summary.sent += 1;
    }
    log.info("message_emails.run", summary);
    return summary;
  },
};
