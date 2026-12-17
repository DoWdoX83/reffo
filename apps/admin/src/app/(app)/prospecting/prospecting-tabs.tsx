"use client";

import { cn } from "@reffo/ui";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/prospecting", key: "overview", exact: true },
  { href: "/prospecting/prospects", key: "prospects" },
  { href: "/prospecting/emails", key: "emails" },
  { href: "/prospecting/campaigns", key: "campaigns" },
  { href: "/prospecting/settings", key: "settings" },
  { href: "/prospecting/logs", key: "logs" },
] as const;

export function ProspectingTabs() {
  const t = useTranslations("admin.prospecting.tabs");
  const pathname = usePathname();
  return (
    <nav
      aria-label={t("label")}
      className="border-border flex max-w-full gap-1 overflow-x-auto border-b"
    >
      {TABS.map((tab) => {
        const active = "exact" in tab ? pathname === tab.href : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "-mb-px shrink-0 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap transition-colors",
              active ? "border-primary text-fg" : "text-fg-muted hover:text-fg border-transparent",
            )}
          >
            {t(tab.key)}
          </Link>
        );
      })}
    </nav>
  );
}
