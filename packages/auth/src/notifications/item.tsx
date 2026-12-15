"use client";

import type { AppNotification, CurrencyCode } from "@reffo/types";
import { cn } from "@reffo/ui";
import { formatMoney } from "@reffo/utils/money";
import {
  BadgeEuro,
  CircleAlert,
  FileSignature,
  Landmark,
  MessageSquare,
  UserPlus,
  Wallet,
} from "lucide-react";
import { useFormatter, useNow, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, type ComponentType, type ReactElement, type SVGProps } from "react";
import type { NotificationsApp } from "./types";

const ICONS: Record<AppNotification["type"], ComponentType<SVGProps<SVGSVGElement>>> = {
  "company.deal_submitted": UserPlus,
  "company.collection_succeeded": Landmark,
  "company.collection_failed": CircleAlert,
  "company.message_received": MessageSquare,
  "partner.deal_signed": FileSignature,
  "partner.commission_payable": BadgeEuro,
  "partner.payment_received": Wallet,
  "partner.message_received": MessageSquare,
};

/** Notifications that open a page; the others are informational. */
export function notificationHref(app: NotificationsApp, n: AppNotification): string | null {
  const partnerId = n.data.partnerId;
  if (n.type === "company.message_received" && app === "company" && partnerId) {
    return n.organizationId ? `/o/${n.organizationId}/messages/${partnerId}` : null;
  }
  if (n.type === "partner.message_received" && app === "partner" && partnerId) {
    return `/messages/${partnerId}`;
  }
  const dealId = n.data.dealId;
  if (!dealId) return null;
  switch (n.type) {
    case "company.deal_submitted":
      return n.organizationId ? `/o/${n.organizationId}/deals/${dealId}` : null;
    case "partner.deal_signed":
    case "partner.commission_payable":
      return app === "partner" ? `/deals/${dealId}` : null;
    default:
      return null;
  }
}

export const NOTIFICATION_CLICKED_EVENT = "reffo:notification-clicked";

export function announceClicked(id: string) {
  window.dispatchEvent(new CustomEvent(NOTIFICATION_CLICKED_EVENT, { detail: id }));
}

export function useNotificationText(n: AppNotification) {
  const t = useTranslations("notifications");
  const format = useFormatter();
  const now = useNow({ updateInterval: 60_000 });
  const { data } = n;
  const amount =
    data.amountMinor !== undefined && data.currency
      ? formatMoney(data.amountMinor, data.currency as CurrencyCode)
      : "";
  const month = data.periodMonth
    ? format.dateTime(new Date(`${data.periodMonth.slice(0, 10)}T12:00:00`), {
        month: "long",
        year: "numeric",
      })
    : "";
  const key = n.type.replace(".", "_");
  const values = {
    prospect: data.prospect ?? data.reference ?? "",
    partner: data.partnerName ?? "",
    company: data.organizationName ?? "",
    amount,
    month,
    author: data.authorName ?? "",
    preview: data.preview ?? "",
  };
  return {
    title: t(`types.${key}.title`, values),
    body: t(`types.${key}.body`, values),
    when: format.relativeTime(new Date(n.createdAt), now),
  };
}

export function NotificationItem({
  app,
  notification,
  onClicked,
  compact = false,
  render,
}: {
  app: NotificationsApp;
  notification: AppNotification;
  onClicked: (id: string) => void;
  compact?: boolean;
  /** Wraps the row (e.g. in a menu item); receives the row element. */
  render?: (row: ReactElement, href: string | null) => ReactElement;
}) {
  const t = useTranslations("notifications");
  const { title, body, when } = useNotificationText(notification);
  const href = notificationHref(app, notification);
  const Icon = ICONS[notification.type] ?? Wallet;
  const unread = notification.clickedAt === null;
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (hoverTimer.current) clearTimeout(hoverTimer.current);
    },
    [],
  );

  const seen = () => {
    if (href || !unread || hoverTimer.current) return;
    hoverTimer.current = setTimeout(() => {
      hoverTimer.current = null;
      onClicked(notification.id);
    }, 300);
  };
  const unseen = () => {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = null;
  };

  const content = (
    <>
      <span
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-full",
          notification.type === "company.collection_failed"
            ? "bg-danger-soft text-danger-fg"
            : unread
              ? "bg-primary-soft text-primary-fg-soft"
              : "bg-surface-muted text-fg-subtle",
        )}
        aria-hidden="true"
      >
        <Icon className="size-4" />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className={cn("text-sm", unread ? "text-fg font-semibold" : "text-fg font-medium")}>
          {title}
        </span>
        <span className={cn("text-fg-muted text-sm", compact && "line-clamp-2")}>{body}</span>
        <span className="text-fg-subtle text-xs">
          {when}
          {notification.data.organizationName && app === "company"
            ? ` · ${notification.data.organizationName}`
            : ""}
        </span>
      </span>
      {unread && (
        <span className="bg-brand mt-1.5 size-2 shrink-0 rounded-full" aria-label={t("unread")} />
      )}
    </>
  );

  const className = cn(
    "flex w-full items-start gap-3 rounded-[0.5rem] px-2.5 py-2.5 text-left",
    href && "hover:bg-surface-muted",
  );

  const row = href ? (
    <Link
      href={href}
      className={className}
      onClick={() => {
        if (unread) onClicked(notification.id);
      }}
    >
      {content}
    </Link>
  ) : (
    <div
      className={className}
      onPointerEnter={seen}
      onPointerLeave={unseen}
      onFocus={seen}
      onBlur={unseen}
    >
      {content}
    </div>
  );

  return render ? render(row, href) : row;
}
