"use client";

import { Avatar, Input, cn } from "@reffo/ui";
import { MessagesSquare, Search } from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import Link from "next/link";
import { useSelectedLayoutSegment } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useMessages } from "./provider";
import type { InboxConversation, MessagesApp } from "./types";

const SEARCH_THRESHOLD = 6;

/**
 * Two panes on large screens (inbox + open conversation); on small screens, either the
 * inbox or the conversation.
 */
export function InboxLayout({ inbox, children }: { inbox: ReactNode; children: ReactNode }) {
  const segment = useSelectedLayoutSegment();
  return (
    <div className="rounded-card border-border bg-surface shadow-card grid h-[calc(100dvh-7rem)] min-h-[28rem] overflow-hidden border lg:grid-cols-[20rem_minmax(0,1fr)]">
      <div
        className={cn("border-border min-h-0 lg:border-r", segment ? "hidden lg:block" : "block")}
      >
        {inbox}
      </div>
      <div className={cn("min-h-0", segment ? "block" : "hidden lg:block")}>{children}</div>
    </div>
  );
}

export function ConversationList({
  app,
  basePath,
  initial,
  emptyText,
}: {
  app: MessagesApp;
  basePath: string;
  initial: InboxConversation[];
  emptyText: string;
}) {
  const t = useTranslations("messages");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const context = useMessages();
  const activeId = useSelectedLayoutSegment();
  const [rows, setRows] = useState(initial);
  const [query, setQuery] = useState("");

  useEffect(() => setRows(initial), [initial]);

  useEffect(() => {
    if (!context) return;
    return context.subscribe((message) => {
      setRows((current) => {
        const index = current.findIndex((row) => row.partnerId === message.partnerId);
        if (index === -1) return current;
        const row = current[index]!;
        const updated: InboxConversation = {
          ...row,
          last: {
            body: message.body,
            side: message.authorSide,
            authorName: message.authorName,
            at: message.createdAt,
          },
          unread: message.authorSide !== app ? row.unread + 1 : row.unread,
        };
        return [updated, ...current.filter((_, i) => i !== index)];
      });
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [app, context?.subscribe]);

  // The open conversation is read.
  useEffect(() => {
    if (!activeId) return;
    setRows((current) =>
      current.some((row) => row.partnerId === activeId && row.unread > 0)
        ? current.map((row) => (row.partnerId === activeId ? { ...row, unread: 0 } : row))
        : current,
    );
  }, [activeId, rows]);

  const visible = useMemo(() => {
    const q = query.trim().toLocaleLowerCase("fr");
    return q ? rows.filter((row) => row.name.toLocaleLowerCase("fr").includes(q)) : rows;
  }, [rows, query]);

  const when = (iso: string) => {
    const date = new Date(iso);
    const sameDay = date.toDateString() === now.toDateString();
    return sameDay
      ? format.dateTime(date, { hour: "2-digit", minute: "2-digit" })
      : format.dateTime(date, { day: "numeric", month: "short" });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-border flex flex-col gap-3 border-b px-4 py-4">
        <h1 className="text-fg text-lg font-semibold tracking-tight">{t("title")}</h1>
        {rows.length > SEARCH_THRESHOLD && (
          <div className="relative">
            <Search
              className="text-fg-subtle pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("searchPlaceholder")}
              aria-label={t("searchPlaceholder")}
              className="h-9 pl-9"
            />
          </div>
        )}
      </div>

      {rows.length === 0 ? (
        <div className="text-fg-muted flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center text-sm">
          <MessagesSquare className="text-fg-subtle size-6" aria-hidden="true" />
          <p className="text-fg font-medium">{t("empty")}</p>
          <p>{emptyText}</p>
        </div>
      ) : visible.length === 0 ? (
        <p className="text-fg-muted px-4 py-6 text-center text-sm">{t("noMatch")}</p>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
          {visible.map((row) => {
            const active = row.partnerId === activeId;
            const unread = !active && row.unread > 0;
            return (
              <li key={row.partnerId}>
                <Link
                  href={`${basePath}/${row.partnerId}`}
                  aria-current={active ? "page" : undefined}
                  data-no-navigation-overlay
                  className={cn(
                    "flex items-center gap-3 rounded-[0.625rem] px-2.5 py-2.5 transition-colors",
                    active ? "bg-primary-soft" : "hover:bg-surface-muted",
                  )}
                >
                  <Avatar name={row.name} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="flex items-baseline gap-2">
                      <span
                        className={cn(
                          "text-fg min-w-0 flex-1 truncate text-sm",
                          unread ? "font-semibold" : "font-medium",
                        )}
                      >
                        {row.name}
                      </span>
                      {row.last && (
                        <span className="text-fg-subtle shrink-0 text-xs">{when(row.last.at)}</span>
                      )}
                    </span>
                    <span className="flex items-center gap-2">
                      <span
                        className={cn(
                          "min-w-0 flex-1 truncate text-sm",
                          unread ? "text-fg" : "text-fg-muted",
                        )}
                      >
                        {row.last
                          ? `${row.last.side === app ? `${t("you")} : ` : ""}${row.last.body}`
                          : t("noMessagesShort")}
                      </span>
                      {unread && (
                        <span className="bg-primary text-on-primary flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full px-1.5 text-[11px] font-semibold">
                          {row.unread > 9 ? "9+" : row.unread}
                          <span className="sr-only">
                            {" "}
                            {t("unreadMessages", { count: row.unread })}
                          </span>
                        </span>
                      )}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/** Right pane when no conversation is open (large screens). */
export function InboxPlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <div className="text-fg-muted flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-sm">
      <span className="bg-primary-soft text-primary-fg-soft flex size-12 items-center justify-center rounded-full">
        <MessagesSquare className="size-5" aria-hidden="true" />
      </span>
      <p className="text-fg font-medium">{title}</p>
      <p className="max-w-sm">{description}</p>
    </div>
  );
}
