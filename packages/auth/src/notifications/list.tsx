"use client";

import type { AppNotification } from "@reffo/types";
import { buttonVariants, Card, EmptyState } from "@reffo/ui";
import { Bell } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";
import { announceClicked, NotificationItem } from "./item";
import type { NotificationsApp, NotificationsPage } from "./types";

export function NotificationList({
  app,
  page,
  basePath,
  click,
}: {
  app: NotificationsApp;
  page: NotificationsPage;
  /** Path of the notifications page; `?page=n` is appended for pagination. */
  basePath: string;
  click: (notificationId: string) => Promise<void>;
}) {
  const t = useTranslations("notifications");
  const [items, setItems] = useState<AppNotification[]>(page.items);
  useEffect(() => setItems(page.items), [page.items]);

  const markClicked = (id: string) => {
    setItems((current) =>
      current.map((n) => (n.id === id ? { ...n, clickedAt: new Date().toISOString() } : n)),
    );
    announceClicked(id);
    click(id).catch(() => undefined);
  };

  const { page: current, pageCount, total } = page.meta;

  if (total === 0) {
    return <EmptyState icon={Bell} title={t("empty")} description={t("emptyHint")} />;
  }

  return (
    <div className="flex flex-col gap-4">
      <Card className="divide-border flex flex-col divide-y p-1">
        {items.map((notification) => (
          <NotificationItem
            key={notification.id}
            app={app}
            notification={notification}
            onClicked={markClicked}
          />
        ))}
      </Card>
      {pageCount > 1 && (
        <nav className="flex items-center justify-between gap-2" aria-label={t("pagination")}>
          <span className="text-fg-muted text-sm">
            {t("pageOf", { page: current, pageCount })}
          </span>
          <div className="flex gap-2">
            {current > 1 && (
              <Link
                href={`${basePath}?page=${current - 1}`}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                {t("previous")}
              </Link>
            )}
            {current < pageCount && (
              <Link
                href={`${basePath}?page=${current + 1}`}
                className={buttonVariants({ variant: "secondary", size: "sm" })}
              >
                {t("next")}
              </Link>
            )}
          </div>
        </nav>
      )}
    </div>
  );
}
