"use server";

import { cookies } from "next/headers";
import { DEV_ACCESS_COOKIE, type DevAccessMode } from "@/lib/dev-access";

/** Development only: forces the subscribed / unsubscribed experience. */
export async function setDevAccessAction(mode: DevAccessMode) {
  if (process.env.NODE_ENV !== "development") return;
  (await cookies()).set(DEV_ACCESS_COOKIE, mode, { path: "/", sameSite: "lax" });
}
