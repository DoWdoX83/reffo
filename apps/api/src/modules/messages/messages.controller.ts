import "server-only";
import { messagesQuerySchema, sendMessageSchema } from "@reffo/validation";
import { cronJob } from "@/lib/http/cron";
import { authed } from "@/lib/http/route";
import { created, noContent, ok } from "@/lib/http/response";
import { messageEmailsService } from "./message-emails.service";
import { messagesService } from "./messages.service";

// ------------------------------------------------------------------ Company

export const listCompanyConversations = authed(async (ctx) =>
  ok(await messagesService.companyConversations(ctx, ctx.params.orgId ?? "")),
);

export const getCompanyUnreadMessages = authed(async (ctx) =>
  ok(await messagesService.companyUnread(ctx, ctx.params.orgId ?? "")),
);

export const listCompanyMessages = authed(async (ctx) =>
  ok(
    await messagesService.companyThread(
      ctx,
      ctx.params.orgId ?? "",
      ctx.params.partnerId ?? "",
      ctx.query(messagesQuerySchema),
    ),
  ),
);

export const sendCompanyMessage = authed(
  async (ctx) =>
    created(
      await messagesService.companySend(
        ctx,
        ctx.params.orgId ?? "",
        ctx.params.partnerId ?? "",
        await ctx.body(sendMessageSchema),
      ),
    ),
  { rateLimit: "write" },
);

export const markCompanyMessagesRead = authed(async (ctx) => {
  await messagesService.companyMarkRead(ctx, ctx.params.orgId ?? "", ctx.params.partnerId ?? "");
  return noContent();
});

// ------------------------------------------------------------------ Partner

export const listPartnerConversations = authed(async (ctx) =>
  ok(await messagesService.partnerConversations(ctx)),
);

export const getPartnerUnreadMessages = authed(async (ctx) =>
  ok(await messagesService.partnerUnread(ctx)),
);

export const listPartnerMessages = authed(async (ctx) =>
  ok(
    await messagesService.partnerThread(
      ctx,
      ctx.params.partnerId ?? "",
      ctx.query(messagesQuerySchema),
    ),
  ),
);

export const sendPartnerMessage = authed(
  async (ctx) =>
    created(
      await messagesService.partnerSend(
        ctx,
        ctx.params.partnerId ?? "",
        await ctx.body(sendMessageSchema),
      ),
    ),
  { rateLimit: "write" },
);

export const markPartnerMessagesRead = authed(async (ctx) => {
  await messagesService.partnerMarkRead(ctx, ctx.params.partnerId ?? "");
  return noContent();
});

/** pg_cron (hourly, via pg_net): e-mails owners about unread partner messages. */
export const runMessageEmails = cronJob("/v1/cron/message-emails", (log) =>
  messageEmailsService.run(log),
);
