"use client";

import { NavigationOverlay } from "@reffo/ui";
import { usePathname, useSearchParams } from "next/navigation";

export function RouteLoadingOverlay() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  return <NavigationOverlay routeKey={`${pathname}?${searchParams.toString()}`} />;
}
