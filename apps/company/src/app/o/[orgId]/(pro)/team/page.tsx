import {
  Avatar,
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@reffo/ui";
import type { Metadata } from "next";
import { getFormatter, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { getOrganization, getTeam } from "@/lib/api";
import { InviteMemberDialog } from "./invite-member-dialog";
import { InvitationActions, RemoveMemberButton } from "./team-actions";

export const metadata: Metadata = { title: "Équipe" };

export default async function TeamPage({ params }: PageProps<"/o/[orgId]/team">) {
  const { orgId } = await params;
  const organization = await getOrganization(orgId);
  if (!organization.permissions.includes("members.read")) notFound();
  const [team, t, format] = await Promise.all([
    getTeam(orgId),
    getTranslations("team"),
    getFormatter(),
  ]);
  const canManage =
    organization.role === "owner" && organization.permissions.includes("members.manage");

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t("title")}</h1>
          <p className="text-fg-muted">{t("subtitle")}</p>
        </div>
        {canManage && <InviteMemberDialog organizationId={orgId} />}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("members.title", { count: team.members.length })}</CardTitle>
          <CardDescription>{t("members.description")}</CardDescription>
        </CardHeader>
        <CardContent className="p-0 pt-3 sm:p-0 sm:pt-3">
          <ul className="divide-border divide-y">
            {team.members.map((member) => {
              const name = member.fullName ?? member.email;
              return (
                <li key={member.id} className="flex items-center gap-3 px-5 py-3.5 sm:px-6">
                  <Avatar name={name} />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                      <span className="truncate">{name}</span>
                      {member.isCurrentUser && <Badge tone="neutral">{t("you")}</Badge>}
                    </p>
                    <p className="text-fg-muted truncate text-sm">
                      {member.fullName ? `${member.email} · ` : ""}
                      {t("members.since", {
                        date: format.dateTime(new Date(member.joinedAt), { dateStyle: "long" }),
                      })}
                    </p>
                  </div>
                  <Badge tone={member.role === "owner" ? "brand" : "neutral"}>
                    {t(`roles.${member.role}`)}
                  </Badge>
                  {canManage && !member.isCurrentUser && (
                    <RemoveMemberButton organizationId={orgId} memberId={member.id} name={name} />
                  )}
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>

      {canManage && team.invitations.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>{t("invitations.title")}</CardTitle>
            <CardDescription>{t("invitations.description")}</CardDescription>
          </CardHeader>
          <CardContent className="p-0 pt-3 sm:p-0 sm:pt-3">
            <ul className="divide-border divide-y">
              {team.invitations.map((invitation) => (
                <li
                  key={invitation.id}
                  className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-center sm:gap-3 sm:px-6"
                >
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{invitation.email}</p>
                    <p className="text-fg-muted text-sm">
                      {t("invitations.expires", {
                        date: format.dateTime(new Date(invitation.expiresAt), {
                          dateStyle: "long",
                        }),
                      })}
                    </p>
                  </div>
                  <InvitationActions
                    organizationId={orgId}
                    invitationId={invitation.id}
                    email={invitation.email}
                  />
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
