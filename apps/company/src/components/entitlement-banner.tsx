import type { Entitlements } from "@reffo/types";
import { getTranslations } from "next-intl/server";

/** Persistent notice when the organization is suspended or closed. */
export async function EntitlementBanner({ entitlements }: { entitlements: Entitlements }) {
  if (entitlements.access !== "suspended") return null;
  const t = await getTranslations("entitlements");
  return (
    <div
      role="status"
      className="border-danger/20 bg-danger-soft text-danger-fg border-b px-4 py-2.5 text-sm lg:px-6"
    >
      {t("suspended")}
    </div>
  );
}
