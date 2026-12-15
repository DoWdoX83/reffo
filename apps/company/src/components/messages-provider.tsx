"use client";

import { MessagesProvider } from "@reffo/auth/messages";
import type { ReactNode } from "react";
import { notificationsSessionAction } from "@/lib/notification-actions";

export function CompanyMessagesProvider({
  organizationId,
  userId,
  initialUnread,
  children,
}: {
  organizationId: string;
  userId: string;
  initialUnread: string[];
  children: ReactNode;
}) {
  return (
    <MessagesProvider
      app="company"
      userId={userId}
      organizationId={organizationId}
      basePath={`/o/${organizationId}/messages`}
      initialUnread={initialUnread}
      session={notificationsSessionAction}
    >
      {children}
    </MessagesProvider>
  );
}
