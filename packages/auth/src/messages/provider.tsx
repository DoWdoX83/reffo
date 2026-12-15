"use client";

import type { Message, MessageSide } from "@reffo/types";
import { toast } from "@reffo/ui";
import { createClient } from "@supabase/supabase-js";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { MessagesApp, MessagesSessionAction } from "./types";

type Row = {
  id: string;
  partner_id: string;
  author_id: string | null;
  author_side: MessageSide;
  author_name: string;
  body: string;
  created_at: string;
};

function fromRow(row: Row): Message {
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

type Listener = (message: Message) => void;

type MessagesContextValue = {
  app: MessagesApp;
  userId: string;
  basePath: string;
  /** Conversations (partner ids) with unread messages from the other side. */
  unread: ReadonlySet<string>;
  subscribe: (listener: Listener) => () => void;
  /** The conversation currently on screen: its messages are read as they arrive. */
  setActive: (partnerId: string | null) => void;
  markRead: (partnerId: string) => void;
};

const MessagesContext = createContext<MessagesContextValue | null>(null);

export function useMessages() {
  return useContext(MessagesContext);
}

/**
 * One live subscription per app shell: new messages update the unread badge, show a
 * toast outside the open conversation, and are forwarded to the mounted thread / inbox.
 * RLS restricts the stream to the conversations the user can read.
 */
export function MessagesProvider({
  app,
  userId,
  organizationId,
  basePath,
  initialUnread,
  session,
  children,
}: {
  app: MessagesApp;
  userId: string;
  /** Company side: limits the stream to the current organization. */
  organizationId?: string;
  /** Inbox path; a conversation lives at `${basePath}/${partnerId}`. */
  basePath: string;
  initialUnread: string[];
  session: MessagesSessionAction;
  children: ReactNode;
}) {
  const t = useTranslations("messages");
  const router = useRouter();
  const [unread, setUnread] = useState<ReadonlySet<string>>(() => new Set(initialUnread));
  const listeners = useRef(new Set<Listener>());
  const active = useRef<string | null>(null);
  const sessionRef = useRef(session);
  sessionRef.current = session;
  const uiRef = useRef({ t, router });
  uiRef.current = { t, router };

  const initialKey = initialUnread.join(",");
  useEffect(() => {
    setUnread(new Set(initialKey ? initialKey.split(",") : []));
  }, [initialKey]);

  const markRead = useCallback((partnerId: string) => {
    setUnread((current) => {
      if (!current.has(partnerId)) return current;
      const next = new Set(current);
      next.delete(partnerId);
      return next;
    });
  }, []);

  const setActive = useCallback(
    (partnerId: string | null) => {
      active.current = partnerId;
      if (partnerId) markRead(partnerId);
    },
    [markRead],
  );

  const subscribe = useCallback((listener: Listener) => {
    listeners.current.add(listener);
    return () => {
      listeners.current.delete(listener);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    let renewTimer: ReturnType<typeof setTimeout> | undefined;
    let cleanup: (() => void) | undefined;

    const onMessage = (message: Message) => {
      for (const listener of listeners.current) listener(message);
      if (message.authorSide === app) return;
      const onScreen = active.current === message.partnerId && !document.hidden;
      if (onScreen) return;
      setUnread((current) => new Set(current).add(message.partnerId));
      if (active.current === message.partnerId) return;
      const { t, router } = uiRef.current;
      const href = `${basePath}/${message.partnerId}`;
      toast(t("toast.title", { author: message.authorName }), {
        description: message.body.length > 140 ? `${message.body.slice(0, 140)}…` : message.body,
        action: { label: t("toast.open"), onClick: () => router.push(href) },
      });
    };

    (async () => {
      const credentials = await sessionRef.current().catch(() => null);
      if (!credentials || cancelled) return;
      let accessToken = credentials.accessToken;
      const supabase = createClient(credentials.url, credentials.publishableKey, {
        accessToken: async () => accessToken,
      });
      await supabase.realtime.setAuth();

      const scheduleRenewal = (expiresAt: number) => {
        const delay = Math.max(30_000, expiresAt - Date.now() - 120_000);
        renewTimer = setTimeout(async () => {
          const next = await sessionRef.current().catch(() => null);
          if (cancelled || !next) return;
          accessToken = next.accessToken;
          await supabase.realtime.setAuth();
          scheduleRenewal(next.expiresAt);
        }, delay);
      };
      scheduleRenewal(credentials.expiresAt);

      const channel = supabase
        .channel(`messages:${app}:${organizationId ?? credentials.userId}`)
        .on<Row>(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "partner_messages",
            ...(organizationId ? { filter: `organization_id=eq.${organizationId}` } : {}),
          },
          (payload) => onMessage(fromRow(payload.new as Row)),
        )
        .subscribe();

      cleanup = () => {
        void supabase.removeChannel(channel);
        void supabase.realtime.disconnect();
      };
      if (cancelled) cleanup();
    })();

    return () => {
      cancelled = true;
      if (renewTimer) clearTimeout(renewTimer);
      cleanup?.();
    };
  }, [app, organizationId, basePath]);

  const value = useMemo<MessagesContextValue>(
    () => ({ app, userId, basePath, unread, subscribe, setActive, markRead }),
    [app, userId, basePath, unread, subscribe, setActive, markRead],
  );

  return <MessagesContext.Provider value={value}>{children}</MessagesContext.Provider>;
}

/** Badge rendered next to the "Messages" navigation item. */
export function UnreadMessagesBadge({ className }: { className?: string }) {
  const t = useTranslations("messages");
  const context = useMessages();
  const count = context?.unread.size ?? 0;
  if (count === 0) return null;
  return (
    <>
      <span
        aria-hidden="true"
        className={
          className ??
          "bg-primary text-on-primary ml-auto flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[11px] leading-none font-semibold"
        }
      >
        {count > 9 ? "9+" : count}
      </span>
      <span className="sr-only">{t("unreadBadge", { count })}</span>
    </>
  );
}
