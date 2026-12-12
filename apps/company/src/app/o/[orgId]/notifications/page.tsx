import { fetchNotifications } from "@reffo/auth/notifications/server";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { CompanyNotificationList } from "@/components/notifications";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage({
  params,
  searchParams,
}: PageProps<"/o/[orgId]/notifications">) {
  const [{ orgId }, { page }] = await Promise.all([params, searchParams]);
  const current = Math.max(1, Number(page) || 1);
  const [data, t] = await Promise.all([
    fetchNotifications("company", { page: current, pageSize: 20 }),
    getTranslations("notifications"),
  ]);

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight">{t("title")}</h1>
        <p className="text-fg-muted">{t("subtitle")}</p>
      </div>
      <CompanyNotificationList organizationId={orgId} page={data} />
    </div>
  );
}
