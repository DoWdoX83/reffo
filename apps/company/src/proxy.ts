import { authProxy } from "@reffo/auth/proxy";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  return authProxy(request, {
    app: "company",
    publicPaths: [
      "/sign-in",
      "/sign-up",
      "/check-email",
      "/forgot-password",
      "/auth/callback",
      "/invitations",
    ],
    guestOnlyPaths: ["/sign-in", "/sign-up"],
  });
}

// The BFF refreshes sessions itself; excluding it keeps request bodies unbuffered.
export const config = {
  matcher: ["/((?!_next/static|_next/image|bff/|icon.svg|favicon.ico|robots.txt).*)"],
};
