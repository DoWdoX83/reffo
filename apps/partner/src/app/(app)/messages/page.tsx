import { InboxPlaceholder } from "@reffo/auth/messages";
import { getTranslations } from "next-intl/server";

export default async function MessagesPage() {
  const t = await getTranslations("messages");
  return <InboxPlaceholder title={t("select.title")} description={t("select.partner")} />;
}
