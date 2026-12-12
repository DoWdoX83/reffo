"use server";

import { uuidSchema } from "@reffo/validation";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { gettingStartedCookie } from "@/lib/getting-started";

export async function hideGettingStartedAction(organizationId: string): Promise<void> {
  const orgId = uuidSchema.safeParse(organizationId);
  if (!orgId.success) return;
  (await cookies()).set(gettingStartedCookie(orgId.data), "1", {
    path: `/o/${orgId.data}`,
    maxAge: 60 * 60 * 24 * 365,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });
  revalidatePath(`/o/${orgId.data}`);
}
