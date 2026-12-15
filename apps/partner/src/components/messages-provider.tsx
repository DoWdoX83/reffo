"use client";

import { MessagesProvider } from "@reffo/auth/messages";
import type { ReactNode } from "react";
import { notificationsSessionAction } from "@/lib/notification-actions";

export function PartnerMessagesProvider({
  userId,
  initialUnread,
  children,
}: {
  userId: string;
  initialUnread: string[];
  children: ReactNode;
}) {
  return (
    <MessagesProvider
      app="partner"
      userId={userId}
      basePath="/messages"
      initialUnread={initialUnread}
      session={notificationsSessionAction}
    >
      {children}
    </MessagesProvider>
  );
}
