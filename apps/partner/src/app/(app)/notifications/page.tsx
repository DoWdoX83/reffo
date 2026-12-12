import { fetchNotifications } from "@reffo/auth/notifications/server";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PartnerNotificationList } from "@/components/notifications";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage({ searchParams }: PageProps<"/notifications">) {
  const { page } = await searchParams;
  const current = Math.max(1, Number(page) || 1);
  const [data, t] = await Promise.all([
    fetchNotifications("partner", { page: current, pageSize: 20 }),
    getTranslations("notifications"),
  ]);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-fg-muted">{t("subtitle")}</p>
      </div>
      <PartnerNotificationList page={data} />
    </div>
  );
}
