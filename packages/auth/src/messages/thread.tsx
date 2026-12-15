"use client";

import type { Message, MessagesPage } from "@reffo/types";
import { Alert, Button, IconButton, Spinner, cn, controlClasses } from "@reffo/ui";
import { MESSAGE_MAX_LENGTH } from "@reffo/validation";
import { MessagesSquare, SendHorizontal } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { useMessages } from "./provider";
import type { MessagesApp, ThreadActions } from "./types";

/** Consecutive messages of the same author within this delay are grouped. */
const GROUP_MS = 5 * 60_000;
const COMPOSER_MAX_HEIGHT = 160;

function dayKey(iso: string) {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function merge(current: Message[], incoming: Message[]) {
  const byId = new Map(current.map((m) => [m.id, m]));
  for (const m of incoming) byId.set(m.id, m);
  return [...byId.values()].sort(
    (a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id),
  );
}

export function MessageThread({
  app,
  partnerId,
  counterpartName,
  initial,
  actions,
  header,
  notice,
  readOnly,
}: {
  app: MessagesApp;
  partnerId: string;
  counterpartName: string;
  initial: MessagesPage;
  actions: ThreadActions;
  header?: ReactNode;
  /** Informational message above the composer (e.g. partner not registered yet). */
  notice?: ReactNode;
  /** Reason why the conversation no longer accepts messages. */
  readOnly?: ReactNode;
}) {
  const t = useTranslations("messages");
  const format = useFormatter();
  const context = useMessages();
  const userId = context?.userId;
  const [messages, setMessages] = useState(initial.items);
  const [before, setBefore] = useState(initial.before);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const stickToBottom = useRef(true);
  const restoreFrom = useRef<number | null>(null);
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const pendingRead = useRef(false);

  const flushRead = useCallback(() => {
    if (!pendingRead.current || document.hidden) return;
    pendingRead.current = false;
    actionsRef.current.markRead().catch(() => undefined);
  }, []);

  // Live messages of this conversation; those of the other side are read on arrival.
  useEffect(() => {
    if (!context) return;
    context.setActive(partnerId);
    const unsubscribe = context.subscribe((message) => {
      if (message.partnerId !== partnerId) return;
      const el = scroller.current;
      stickToBottom.current =
        message.authorId === userId ||
        !el ||
        el.scrollHeight - el.scrollTop - el.clientHeight < 120;
      setMessages((current) => merge(current, [message]));
      if (message.authorSide !== app) {
        pendingRead.current = true;
        flushRead();
      }
    });
    const onVisible = () => {
      if (document.hidden) return;
      flushRead();
      context.markRead(partnerId);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      unsubscribe();
      document.removeEventListener("visibilitychange", onVisible);
      context.setActive(null);
    };
    // The context object changes with the unread set; only its stable callbacks matter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [partnerId, app, userId, flushRead, context?.subscribe, context?.setActive]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (restoreFrom.current !== null) {
      el.scrollTop = el.scrollHeight - restoreFrom.current;
      restoreFrom.current = null;
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages]);

  const resizeComposer = () => {
    const el = composer.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, COMPOSER_MAX_HEIGHT)}px`;
  };

  const loadOlder = async () => {
    if (!before || loadingOlder) return;
    setLoadingOlder(true);
    const page = await actions.loadOlder(before).catch(() => null);
    setLoadingOlder(false);
    if (!page) return;
    restoreFrom.current = scroller.current?.scrollHeight ?? null;
    stickToBottom.current = false;
    setMessages((current) => merge(current, page.items));
    setBefore(page.before);
  };

  const send = async () => {
    const body = draft.trim();
    if (!body || sending) return;
    setSending(true);
    setError(null);
    const result = await actions
      .send(body)
      .catch(() => ({ ok: false as const, error: t("sendError") }));
    setSending(false);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    stickToBottom.current = true;
    setMessages((current) => merge(current, [result.message]));
    setDraft("");
    requestAnimationFrame(() => {
      resizeComposer();
      composer.current?.focus();
    });
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send();
    }
  };

  const dayLabel = (iso: string) => {
    const date = new Date(iso);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(today.getDate() - 1);
    if (dayKey(iso) === dayKey(today.toISOString())) return t("today");
    if (dayKey(iso) === dayKey(yesterday.toISOString())) return t("yesterday");
    return format.dateTime(date, {
      weekday: "long",
      day: "numeric",
      month: "long",
      ...(date.getFullYear() !== today.getFullYear() ? { year: "numeric" } : {}),
    });
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      {header}
      <div
        ref={scroller}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-6"
        aria-live="polite"
        aria-relevant="additions"
      >
        {before && (
          <div className="mb-4 flex justify-center">
            <Button variant="ghost" size="sm" onClick={loadOlder} loading={loadingOlder}>
              {t("older")}
            </Button>
          </div>
        )}
        {messages.length === 0 ? (
          <div className="text-fg-muted flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-sm">
            <span className="bg-primary-soft text-primary-fg-soft flex size-11 items-center justify-center rounded-full">
              <MessagesSquare className="size-5" aria-hidden="true" />
            </span>
            <p className="text-fg font-medium">{t("noMessages")}</p>
            <p className="max-w-xs">{t(`start.${app}`, { name: counterpartName })}</p>
          </div>
        ) : (
          <ol className="flex flex-col">
            {messages.map((message, index) => {
              const previous = messages[index - 1];
              const newDay = !previous || dayKey(previous.createdAt) !== dayKey(message.createdAt);
              const grouped =
                !newDay &&
                previous !== undefined &&
                previous.authorSide === message.authorSide &&
                previous.authorName === message.authorName &&
                new Date(message.createdAt).getTime() - new Date(previous.createdAt).getTime() <
                  GROUP_MS;
              const ours = message.authorSide === app;
              const mine = message.authorId !== null && message.authorId === userId;
              return (
                <Fragment key={message.id}>
                  {newDay && (
                    <li className="text-fg-subtle my-3 flex items-center gap-3 text-xs font-medium first:mt-0">
                      <span className="bg-border h-px flex-1" aria-hidden="true" />
                      <span className="first-letter:uppercase">{dayLabel(message.createdAt)}</span>
                      <span className="bg-border h-px flex-1" aria-hidden="true" />
                    </li>
                  )}
                  <li
                    className={cn(
                      "flex flex-col",
                      ours ? "items-end" : "items-start",
                      grouped ? "mt-1" : "mt-3",
                    )}
                  >
                    {!grouped && (
                      <span className="text-fg-muted mb-1 px-1 text-xs">
                        <span className="text-fg font-medium">
                          {mine ? t("you") : message.authorName}
                        </span>
                        {" · "}
                        {format.dateTime(new Date(message.createdAt), {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </span>
                    )}
                    <p
                      className={cn(
                        "max-w-[min(36rem,85%)] rounded-2xl px-3.5 py-2 text-sm leading-relaxed break-words whitespace-pre-wrap",
                        mine
                          ? "bg-primary text-on-primary"
                          : ours
                            ? "bg-primary-soft text-fg"
                            : "bg-surface-muted text-fg",
                      )}
                      title={format.dateTime(new Date(message.createdAt), {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    >
                      {message.body}
                    </p>
                  </li>
                </Fragment>
              );
            })}
          </ol>
        )}
      </div>

      <div className="border-border border-t px-4 py-3 sm:px-6">
        {readOnly ? (
          <Alert tone="info">{readOnly}</Alert>
        ) : (
          <form
            className="flex flex-col gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              void send();
            }}
          >
            {notice && <p className="text-fg-muted text-xs">{notice}</p>}
            {error && <Alert tone="danger">{error}</Alert>}
            <div className="flex items-end gap-2">
              <label htmlFor={`composer-${partnerId}`} className="sr-only">
                {t("placeholder")}
              </label>
              <textarea
                id={`composer-${partnerId}`}
                ref={composer}
                rows={1}
                value={draft}
                maxLength={MESSAGE_MAX_LENGTH}
                placeholder={t("placeholder")}
                onChange={(event) => {
                  setDraft(event.target.value);
                  resizeComposer();
                }}
                onKeyDown={onKeyDown}
                className={cn(controlClasses, "min-h-10 flex-1 resize-none py-2 leading-relaxed")}
              />
              <IconButton
                type="submit"
                label={t("send")}
                variant="primary"
                disabled={!draft.trim() || sending}
                className="size-10 shrink-0"
              >
                {sending ? <Spinner label="" /> : <SendHorizontal />}
              </IconButton>
            </div>
            <p className="text-fg-subtle hidden text-xs sm:block">{t("hint")}</p>
          </form>
        )}
      </div>
    </div>
  );
}
