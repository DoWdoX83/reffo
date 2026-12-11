import { redirect } from "next/navigation";
import { getMe } from "@/lib/api";

/** Entry point: onboarding when the user has no organization, otherwise the first one. */
export default async function Home() {
  const me = await getMe();
  const first = me.organizations[0];
  redirect(first ? `/o/${first.id}` : "/onboarding");
}
