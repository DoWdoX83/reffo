"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { site } from "@/lib/site";

const KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

/**
 * Visitors coming from an outreach e-mail keep the campaign parameters on internal links and
 * on the sign-up link, so the sign-up can be attributed without any cookie or storage.
 * Links are rewritten on mount and again on click, for links rendered later (mobile menu).
 */
export function OutreachLinks() {
  const pathname = usePathname();
  const router = useRouter();
  useEffect(() => {
    const current = new URLSearchParams(window.location.search);
    if (current.get("utm_source") !== "reffo_outreach") return;
    const utm = KEYS.flatMap((k) => (current.get(k) ? [[k, current.get(k)!] as const] : []));
    const targets = [window.location.origin, site.companyAppUrl];

    /** Returns the tagged URL when the link needed the parameters. */
    const tag = (a: HTMLAnchorElement) => {
      let url: URL;
      try {
        url = new URL(a.href);
      } catch {
        return null;
      }
      if (!targets.includes(url.origin) || url.searchParams.has("utm_source")) return null;
      if (url.origin === site.companyAppUrl && url.pathname !== "/sign-up") return null;
      for (const [k, v] of utm) url.searchParams.set(k, v);
      a.href = url.toString();
      return url;
    };
    // next/link navigates with its own `href` prop, not the DOM attribute: internal links
    // are pushed with the parameters instead (Link skips navigation once defaultPrevented).
    const onClick = (event: MouseEvent) => {
      const a = (event.target as Element | null)?.closest?.("a[href]");
      if (!(a instanceof HTMLAnchorElement)) return;
      const url = tag(a);
      const plainClick = event.type === "click" && event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
      if (url && plainClick && url.origin === window.location.origin && (!a.target || a.target === "_self") && !a.hasAttribute("download")) {
        event.preventDefault();
        router.push(`${url.pathname}${url.search}${url.hash}`);
      }
    };

    document.querySelectorAll<HTMLAnchorElement>("a[href]").forEach(tag);
    document.addEventListener("click", onClick, true);
    document.addEventListener("auxclick", onClick, true);
    return () => {
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("auxclick", onClick, true);
    };
  }, [pathname, router]);
  return null;
}
