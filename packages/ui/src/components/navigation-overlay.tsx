"use client";

import { useEffect, useState } from "react";
import { Spinner } from "./spinner";

const SHOW_DELAY_MS = 120;
const SAFETY_TIMEOUT_MS = 20_000;

function isInternalNavigation(event: MouseEvent): boolean {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  const anchor = (event.target as Element | null)?.closest?.("a");
  if (!anchor || !anchor.href) return false;
  if ((anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return false;
  if (anchor.closest("[data-no-navigation-overlay]")) return false;
  const url = new URL(anchor.href, window.location.href);
  if (url.origin !== window.location.origin) return false;
  return url.pathname !== window.location.pathname || url.search !== window.location.search;
}

/**
 * Dims the page and shows a spinner while a client-side link navigation is in flight.
 * `routeKey` must change when the new route commits (pathname + search params).
 * Only appears after a short delay so instant (prefetched) navigations don't flash.
 */
export function NavigationOverlay({
  routeKey,
  label = "Chargement…",
}: {
  routeKey: string;
  label?: string;
}) {
  const [pending, setPending] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setPending(false);
  }, [routeKey]);

  useEffect(() => {
    // Capture phase: Next's <Link> calls preventDefault before a bubbling document listener runs.
    const onClick = (event: MouseEvent) => {
      if (isInternalNavigation(event)) setPending(true);
    };
    const reset = () => setPending(false);
    document.addEventListener("click", onClick, true);
    window.addEventListener("popstate", reset);
    window.addEventListener("pageshow", reset);
    return () => {
      document.removeEventListener("click", onClick, true);
      window.removeEventListener("popstate", reset);
      window.removeEventListener("pageshow", reset);
    };
  }, []);

  useEffect(() => {
    if (!pending) {
      setVisible(false);
      return;
    }
    const show = setTimeout(() => setVisible(true), SHOW_DELAY_MS);
    const giveUp = setTimeout(() => setPending(false), SAFETY_TIMEOUT_MS);
    return () => {
      clearTimeout(show);
      clearTimeout(giveUp);
    };
  }, [pending]);

  if (!visible) return null;

  return (
    <div
      className="bg-fg/20 animate-fade-in fixed inset-0 z-[60] flex cursor-wait items-center justify-center backdrop-blur-[2px] print:hidden"
      role="status"
      aria-live="polite"
    >
      <div className="rounded-card bg-surface shadow-overlay animate-scale-in flex items-center gap-3 px-5 py-4">
        <Spinner className="text-primary [&_svg]:size-6" label={label} />
        <span className="text-fg text-sm font-medium" aria-hidden="true">
          {label}
        </span>
      </div>
    </div>
  );
}
