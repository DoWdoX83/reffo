"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { site } from "@/lib/site";

const KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

/**
 * Visitors coming from an outreach e-mail keep the campaign parameters on internal links and
 * on the sign-up link, so the sign-up can be attributed without any cookie or storage.
 */
export function OutreachLinks() {
  const pathname = usePathname();
  useEffect(() => {
    const current = new URLSearchParams(window.location.search);
    if (current.get("utm_source") !== "reffo_outreach") return;
    const utm = KEYS.flatMap((k) => (current.get(k) ? [[k, current.get(k)!] as const] : []));
    const targets = [window.location.origin, site.companyAppUrl];
    for (const a of document.querySelectorAll<HTMLAnchorElement>("a[href]")) {
      let url: URL;
      try {
        url = new URL(a.href);
      } catch {
        continue;
      }
      if (!targets.includes(url.origin) || url.searchParams.has("utm_source")) continue;
      if (url.origin === site.companyAppUrl && url.pathname !== "/sign-up") continue;
      for (const [k, v] of utm) url.searchParams.set(k, v);
      a.href = url.toString();
    }
  }, [pathname]);
  return null;
}
