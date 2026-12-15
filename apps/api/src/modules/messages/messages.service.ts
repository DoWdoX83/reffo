import "server-only";
import type {
  CompanyConversation,
  ConversationPreview,
  Message,
  MessageSide,
  MessagesPage,
  PartnerConversation,
} from "@reffo/types";
import { uuidSchema, type MessagesQuery, type SendMessageInput } from "@reffo/validation";
import { AppError } from "@/errors/app-error";
import type { AuthedContext } from "@/lib/http/route";

const COLUMNS = "id, partner_id, author_id, author_side, author_name, body, created_at";

type MessageRow = {
  id: string;
  partner_id: string;
  author_id: string | null;
  author_side: MessageSide;
  author_name: string;
  body: string;
  created_at: string;
};

type PreviewRow = {
  last_body: string | null;
  last_side: MessageSide | null;
  last_author: string | null;
  last_at: string | null;
};

function toMessage(row: MessageRow): Message {
  return {
    id: row.id,
    partnerId: row.partner_id,
    authorId: row.author_id,
    authorSide: row.author_side,
    authorName: row.author_name,
    body: row.body,
    createdAt: row.created_at,
  };
}

function toPreview(row: PreviewRow): ConversationPreview | null {
  if (!row.last_at || row.last_body === null || !row.last_side) return null;
  return {
    body: row.last_body,
    side: row.last_side,
    authorName: row.last_author ?? "",
    at: row.last_at,
  };
}

function parseId(raw: string) {
  const id = uuidSchema.safeParse(raw);
  if (!id.success) throw new AppError("NOT_FOUND");
  return id.data;
}

async function loadMessage(ctx: AuthedContext, id: string): Promise<Message> {
  const { data, error } = await ctx.db
    .from("partner_messages")
    .select(COLUMNS)
    .eq("id", id)
    .single();
  if (error) throw error;
  return toMessage(data as MessageRow);
}

/** Thread scope: the company side is additionally bound to the organization in the URL. */
async function listThread(
  ctx: AuthedContext,
  side: MessageSide,
  partnerId: string,
  query: MessagesQuery,
  organizationId?: string,
): Promise<MessagesPage> {
  const access = await ctx.db.rpc("mark_partner_messages_read", {
    p_partner_id: partnerId,
    p_side: side,
  });
  if (access.error) throw access.error;

  let request = ctx.db
    .from("partner_messages")
    .select(COLUMNS)
    .eq("partner_id", partnerId)
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(query.limit + 1);
  if (organizationId) request = request.eq("organization_id", organizationId);
  if (query.before) request = request.lt("created_at", query.before);
  const { data, error } = await request;
  if (error) throw error;

  const rows = (data ?? []) as MessageRow[];
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  return {
    items: page.reverse().map(toMessage),
    before: hasMore ? (page[0]?.created_at ?? null) : null,
  };
}

async function send(
  ctx: AuthedContext,
  side: MessageSide,
  partnerId: string,
  input: SendMessageInput,
): Promise<Message> {
  const { data, error } = await ctx.db.rpc("send_partner_message", {
    p_partner_id: partnerId,
    p_side: side,
    p_body: input.body,
  });
  if (error) throw error;
  ctx.log.info("messages.sent", { partnerId, side });
  return loadMessage(ctx, data as string);
}

async function markRead(ctx: AuthedContext, side: MessageSide, partnerId: string) {
  const { error } = await ctx.db.rpc("mark_partner_messages_read", {
    p_partner_id: partnerId,
    p_side: side,
  });
  if (error) throw error;
}

/** Ids of the conversations (partner ids) with unread messages. */
async function unreadConversations(
  ctx: AuthedContext,
  side: MessageSide,
  organizationId?: string,
): Promise<string[]> {
  const { data, error } = await ctx.db.rpc("unread_conversation_ids", {
    p_side: side,
    ...(organizationId ? { p_organization_id: organizationId } : {}),
  });
  if (error) throw error;
  return (data ?? []) as string[];
}

/** Ensures the partner belongs to the organization of the URL. */
async function requireOrgPartner(ctx: AuthedContext, rawOrgId: string, rawPartnerId: string) {
  const organizationId = parseId(rawOrgId);
  const partnerId = parseId(rawPartnerId);
  const { data, error } = await ctx.db
    .from("partners")
    .select("id")
    .eq("id", partnerId)
    .eq("organization_id", organizationId)
    .maybeSingle();
  if (error) throw error;
  if (!data) throw new AppError("NOT_FOUND");
  return { organizationId, partnerId };
}

export const messagesService = {
  // ------------------------------------------------------------------ Company
  async companyConversations(ctx: AuthedContext, rawOrgId: string): Promise<CompanyConversation[]> {
    const { data, error } = await ctx.db.rpc("company_conversations", {
      p_organization_id: parseId(rawOrgId),
    });
    if (error) throw error;
    return (data ?? []).map((row) => ({
      partnerId: row.partner_id,
      partnerName: row.partner_name,
      reachable: row.reachable,
      last: toPreview(row),
      unread: row.unread,
    }));
  },

  async companyThread(
    ctx: AuthedContext,
    rawOrgId: string,
    rawPartnerId: string,
    query: MessagesQuery,
  ) {
    const { organizationId, partnerId } = await requireOrgPartner(ctx, rawOrgId, rawPartnerId);
    return listThread(ctx, "company", partnerId, query, organizationId);
  },

  async companySend(
    ctx: AuthedContext,
    rawOrgId: string,
    rawPartnerId: string,
    input: SendMessageInput,
  ) {
    const { partnerId } = await requireOrgPartner(ctx, rawOrgId, rawPartnerId);
    return send(ctx, "company", partnerId, input);
  },

  async companyMarkRead(ctx: AuthedContext, rawOrgId: string, rawPartnerId: string) {
    const { partnerId } = await requireOrgPartner(ctx, rawOrgId, rawPartnerId);
    await markRead(ctx, "company", partnerId);
  },

  async companyUnread(ctx: AuthedContext, rawOrgId: string) {
    return unreadConversations(ctx, "company", parseId(rawOrgId));
  },

  // ------------------------------------------------------------------ Partner
  async partnerConversations(ctx: AuthedContext): Promise<PartnerConversation[]> {
    const { data, error } = await ctx.db.rpc("partner_conversations");
    if (error) throw error;
    return (data ?? []).map((row) => ({
      partnerId: row.partner_id,
      organizationId: row.organization_id,
      organizationName: row.organization_name,
      last: toPreview(row),
      unread: row.unread,
    }));
  },

  async partnerThread(ctx: AuthedContext, rawPartnerId: string, query: MessagesQuery) {
    return listThread(ctx, "partner", parseId(rawPartnerId), query);
  },

  async partnerSend(ctx: AuthedContext, rawPartnerId: string, input: SendMessageInput) {
    return send(ctx, "partner", parseId(rawPartnerId), input);
  },

  async partnerMarkRead(ctx: AuthedContext, rawPartnerId: string) {
    await markRead(ctx, "partner", parseId(rawPartnerId));
  },

  async partnerUnread(ctx: AuthedContext) {
    return unreadConversations(ctx, "partner");
  },
};
