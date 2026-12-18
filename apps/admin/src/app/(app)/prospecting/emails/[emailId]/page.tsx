import { Alert, Card, CardTitle } from "@reffo/ui";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { DefinitionList, PageHeader } from "@/components/page";
import { getOutreachEmail } from "@/lib/api";
import { dateTime } from "@/lib/format";
import { EmailBadge } from "../../badges";
import { EmailDecisionButtons, EmailEditor } from "./email-actions";

export const metadata: Metadata = { title: "E-mail de prospection" };

const EDITABLE = ["draft", "to_review", "approved"];

export default async function EmailPage({ params }: PageProps<"/prospecting/emails/[emailId]">) {
  const { emailId } = await params;
  const [e, t, tp] = await Promise.all([
    getOutreachEmail(emailId),
    getTranslations("admin.prospecting.email"),
    getTranslations("admin.prospecting"),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title={e.subject}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <EmailBadge status={e.status} />
            <span>{tp(`variant.${e.variant}`)}</span>
            <span>· {tp(`sectorShort.${e.sector}`)}</span>
          </span>
        }
        back={{ href: "/prospecting/emails", label: t("back") }}
        actions={
          <EmailDecisionButtons
            emailId={e.id}
            status={e.status}
            canApprove={e.validationErrors.length === 0}
            canRetry={e.status === "failed" && e.failureKind === "definite"}
          />
        }
      />

      {e.validationErrors.length > 0 && (
        <Alert tone="warning" title={t("validation")}>
          <ul className="list-disc pl-4">
            {e.validationErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </Alert>
      )}
      {e.failureKind === "ambiguous" && <Alert tone="danger">{t("ambiguous")}</Alert>}

      <div className="grid gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card className="flex flex-col gap-3 p-5">
          <CardTitle>{t("preview")}</CardTitle>
          <p className="text-sm font-semibold">{e.subject}</p>
          {e.previewHtml && (
            <iframe
              title={t("preview")}
              srcDoc={e.previewHtml}
              sandbox="allow-popups allow-popups-to-escape-sandbox"
              className="border-border h-[720px] w-full rounded-lg border"
            />
          )}
          <details className="text-sm" open={!e.previewHtml}>
            <summary className="text-fg-muted cursor-pointer">{t("textVersion")}</summary>
            <pre className="text-fg mt-2 font-sans text-sm leading-relaxed whitespace-pre-wrap">{e.preview}</pre>
          </details>
        </Card>

        <div className="flex flex-col gap-4">
          <Card className="flex flex-col gap-4 p-5">
            <CardTitle>{t("details")}</CardTitle>
            <DefinitionList
              items={[
                {
                  label: t("campaign"),
                  value: <Link href={`/prospecting/campaigns/${e.campaignId}`} className="hover:underline">{e.campaignName ?? "—"}</Link>,
                },
                {
                  label: tp("emails.columns.company"),
                  value: <Link href={`/prospecting/prospects/${e.companyId}`} className="hover:underline">{e.companyName ?? "—"}</Link>,
                },
                { label: t("recipient"), value: e.recipient ?? "—" },
                { label: t("argument"), value: e.argument ?? "—" },
                { label: t("sentAt"), value: dateTime(e.sentAt) },
                ...(e.sentAt
                  ? [
                      {
                        label: t("visits"),
                        value:
                          e.visitCount > 0
                            ? t("visitsValue", { count: e.visitCount, first: dateTime(e.firstVisitAt), last: dateTime(e.lastVisitAt) })
                            : t("noVisit"),
                      },
                    ]
                  : []),
                ...(e.error ? [{ label: t("error"), value: e.error }] : []),
              ]}
            />
          </Card>
          {EDITABLE.includes(e.status) && (
            <Card className="flex flex-col gap-4 p-5">
              <CardTitle>{t("edit")}</CardTitle>
              <EmailEditor emailId={e.id} subject={e.subject} body={e.body} />
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
