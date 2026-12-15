"use client";

import type { AppNotification, NotificationType } from "@reffo/types";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  IconButton,
  toast,
} from "@reffo/ui";
import { createClient } from "@supabase/supabase-js";
import { Bell, BellOff } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { NOTIFICATION_CLICKED_EVENT, NotificationItem, notificationHref } from "./item";
import type { NotificationActions, NotificationsApp, NotificationsPage } from "./types";

const MENU_SIZE = 5;

type Row = {
  id: string;
  type: string;
  organization_id: string | null;
  data: AppNotification["data"] | null;
  clicked_at: string | null;
  created_at: string;
};

function fromRow(row: Row): AppNotification {
  return {
    id: row.id,
    type: row.type as NotificationType,
    organizationId: row.organization_id,
    data: row.data ?? {},
    clickedAt: row.clicked_at,
    createdAt: row.created_at,
  };
}

export function NotificationBell({
  app,
  initial,
  seeAllHref,
  actions,
}: {
  app: NotificationsApp;
  initial: NotificationsPage | null;
  seeAllHref: string;
  actions: NotificationActions;
}) {
  const t = useTranslations("notifications");
  const router = useRouter();
  const [items, setItems] = useState(initial?.items.slice(0, MENU_SIZE) ?? []);
  const [unclicked, setUnclicked] = useState(initial?.meta.unclicked ?? 0);
  const actionsRef = useRef(actions);
  actionsRef.current = actions;
  const uiRef = useRef({ t, router });
  uiRef.current = { t, router };

  const refresh = useCallback(async () => {
    const page = await actionsRef.current.refresh().catch(() => null);
    if (!page) return;
    setItems(page.items.slice(0, MENU_SIZE));
    setUnclicked(page.meta.unclicked);
  }, []);

  const applyClicked = useCallback((id: string) => {
    setItems((current) => {
      const target = current.find((n) => n.id === id);
      if (target && target.clickedAt === null) {
        return current.map((n) =>
          n.id === id ? { ...n, clickedAt: new Date().toISOString() } : n,
        );
      }
      return current;
    });
    setUnclicked((count) => Math.max(0, count - 1));
  }, []);

  const markClicked = useCallback(
    (id: string) => {
      applyClicked(id);
      actionsRef.current.click(id).catch(() => undefined);
    },
    [applyClicked],
  );

  // Clicks made on the full notifications page.
  useEffect(() => {
    const onClicked = (event: Event) => applyClicked((event as CustomEvent<string>).detail);
    window.addEventListener(NOTIFICATION_CLICKED_EVENT, onClicked);
    return () => window.removeEventListener(NOTIFICATION_CLICKED_EVENT, onClicked);
  }, [applyClicked]);

  // Live delivery through Supabase Realtime (RLS restricts rows to the user).
  useEffect(() => {
    let cancelled = false;
    let renewTimer: ReturnType<typeof setTimeout> | undefined;
    let cleanup: (() => void) | undefined;

    (async () => {
      const session = await actionsRef.current.session().catch(() => null);
      if (!session || cancelled) return;
      let accessToken = session.accessToken;
      const supabase = createClient(session.url, session.publishableKey, {
        accessToken: async () => accessToken,
      });
      await supabase.realtime.setAuth();

      const scheduleRenewal = (expiresAt: number) => {
        const delay = Math.max(30_000, expiresAt - Date.now() - 120_000);
        renewTimer = setTimeout(async () => {
          const next = await actionsRef.current.session().catch(() => null);
          if (cancelled || !next) return;
          accessToken = next.accessToken;
          await supabase.realtime.setAuth();
          scheduleRenewal(next.expiresAt);
        }, delay);
      };
      scheduleRenewal(session.expiresAt);

      const channel = supabase
        .channel(`notifications:${session.userId}`)
        .on<Row>(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${session.userId}`,
          },
          (payload) => {
            const notification = fromRow(payload.new as Row);
            if (!notification.type.startsWith(`${app}.`)) return;
            setItems((current) =>
              [notification, ...current.filter((n) => n.id !== notification.id)].slice(
                0,
                MENU_SIZE,
              ),
            );
            setUnclicked((count) => count + 1);
            // Messages have their own live toast (MessagesProvider).
            if (notification.type.endsWith(".message_received")) return;
            const href = notificationHref(app, notification);
            const { t, router } = uiRef.current;
            toast(t(`types.${notification.type.replace(".", "_")}.title`), {
              description: notification.data.prospect ?? notification.data.organizationName,
              action: href
                ? {
                    label: t("open"),
                    onClick: () => {
                      markClicked(notification.id);
                      router.push(href);
                    },
                  }
                : undefined,
            });
          },
        )
        .on(
          "postgres_changes",
          {
            event: "UPDATE",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${session.userId}`,
          },
          () => void refresh(),
        )
        // Catches up on changes made while the page was rendering (e.g. a conversation
        // marked read by the server before this channel existed).
        .subscribe((status) => {
          if (status === "SUBSCRIBED") void refresh();
        });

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
  }, [app, markClicked, refresh]);

  const label = unclicked > 0 ? t("bellUnread", { count: unclicked }) : t("bell");

  return (
    <DropdownMenu
      onOpenChange={(open) => {
        if (open) void refresh();
      }}
    >
      <DropdownMenuTrigger asChild>
        <IconButton label={label} className="relative">
          <Bell />
          {unclicked > 0 && (
            <span
              aria-hidden="true"
              className="bg-primary text-on-primary ring-background absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[10px] leading-none font-semibold ring-2"
            >
              {unclicked > 9 ? "9+" : unclicked}
            </span>
          )}
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-[22rem] p-0">
        <div className="flex items-center justify-between px-3.5 pt-3 pb-2">
          <span className="text-fg text-sm font-semibold">{t("title")}</span>
          {unclicked > 0 && (
            <span className="text-fg-muted text-xs">{t("unclicked", { count: unclicked })}</span>
          )}
        </div>
        {items.length === 0 ? (
          <div className="text-fg-muted flex flex-col items-center gap-2 px-4 py-8 text-center text-sm">
            <BellOff className="text-fg-subtle size-5" aria-hidden="true" />
            {t("empty")}
          </div>
        ) : (
          <div className="flex flex-col gap-0.5 px-1 pb-1">
            {items.map((notification) => (
              <NotificationItem
                key={notification.id}
                app={app}
                notification={notification}
                onClicked={markClicked}
                compact
                render={(row, href) => (
                  <DropdownMenuItem
                    asChild
                    className="items-start gap-3 py-2.5"
                    onSelect={href ? undefined : (event) => event.preventDefault()}
                  >
                    {row}
                  </DropdownMenuItem>
                )}
              />
            ))}
          </div>
        )}
        <DropdownMenuSeparator className="my-0" />
        <DropdownMenuItem asChild className="justify-center rounded-none py-2.5 font-medium">
          <Link href={seeAllHref}>{t("seeAll")}</Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
