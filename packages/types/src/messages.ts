export type MessageSide = "company" | "partner";

export type Message = {
  id: string;
  partnerId: string;
  authorId: string | null;
  authorSide: MessageSide;
  authorName: string;
  body: string;
  createdAt: string;
};

export type ConversationPreview = {
  body: string;
  side: MessageSide;
  authorName: string;
  at: string;
};

/** Company inbox row: one per partner. */
export type CompanyConversation = {
  partnerId: string;
  partnerName: string;
  /** False when the partner is archived or has no active account (read-only thread). */
  reachable: boolean;
  last: ConversationPreview | null;
  unread: number;
};

/** Partner inbox row: one per company relationship. */
export type PartnerConversation = {
  partnerId: string;
  organizationId: string;
  organizationName: string;
  last: ConversationPreview | null;
  unread: number;
};

export type MessagesPage = {
  items: Message[];
  /** Cursor (ISO date) to load older messages, null when the start was reached. */
  before: string | null;
};
