import type { Message, MessageSide, MessagesPage } from "@reffo/types";
import type { RealtimeSession } from "../notifications/types";

export type MessagesApp = MessageSide;

export type SendResult = { ok: true; message: Message } | { ok: false; error: string };

/** Server actions bound to one conversation by each app. */
export type ThreadActions = {
  send: (body: string) => Promise<SendResult>;
  loadOlder: (before: string) => Promise<MessagesPage | null>;
  markRead: () => Promise<void>;
};

export type MessagesSessionAction = () => Promise<RealtimeSession | null>;

/** Inbox row, normalized for both apps. */
export type InboxConversation = {
  partnerId: string;
  name: string;
  last: { body: string; side: MessageSide; authorName: string; at: string } | null;
  unread: number;
};
