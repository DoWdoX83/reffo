import { getTranslations } from "next-intl/server";
import { getMessages, getOrganization, getPartner, hasFullAccess } from "@/lib/api";
import { CompanyThread } from "./company-thread";

export default async function ConversationPage({
  params,
}: PageProps<"/o/[orgId]/messages/[partnerId]">) {
  const { orgId, partnerId } = await params;
  const [organization, partner, messages, t] = await Promise.all([
    getOrganization(orgId),
    getPartner(orgId, partnerId),
    getMessages(orgId, partnerId),
    getTranslations("messages"),
  ]);
  const archived = partner.status === "archived";

  return (
    <CompanyThread
      key={partnerId}
      organizationId={orgId}
      partnerId={partnerId}
      partnerName={partner.displayName}
      partnerHref={hasFullAccess(organization) ? `/o/${orgId}/partners/${partnerId}` : null}
      initial={messages}
      readOnly={archived ? t("readOnly.archived") : null}
      notice={!archived && !partner.hasAccount ? t("notice.noAccount") : null}
    />
  );
}
