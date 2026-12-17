"use client";

import { Button, Field, Input, Textarea, toast } from "@reffo/ui";
import type { OutreachEmailStatus } from "@reffo/types";
import { Check, RotateCcw, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { decideOutreachEmailAction, updateOutreachEmailAction } from "@/lib/prospecting-actions";

const PLACEHOLDER = "{{LIEN_REFFO}}";

export function EmailEditor({ emailId, subject, body }: { emailId: string; subject: string; body: string }) {
  const t = useTranslations("admin.prospecting.email");
  const router = useRouter();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();

  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    start(async () => {
      const result = await updateOutreachEmailAction(emailId, {
        subject: String(form.get("subject") ?? ""),
        body: String(form.get("body") ?? ""),
      });
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        if (!result.fieldErrors) toast.error(result.message);
        return;
      }
      setErrors({});
      toast.success(t("saved"));
      router.refresh();
    });
  };

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <Field label={t("subject")} error={errors.subject}>
        <Input name="subject" defaultValue={subject} required maxLength={200} />
      </Field>
      <Field label={t("body")} hint={t("bodyHint", { placeholder: PLACEHOLDER })} error={errors.body}>
        <Textarea name="body" defaultValue={body} required rows={14} maxLength={4000} />
      </Field>
      <div>
        <Button type="submit" loading={pending}>
          {t("save")}
        </Button>
      </div>
    </form>
  );
}

export function EmailDecisionButtons({
  emailId,
  status,
  canApprove,
  canRetry,
}: {
  emailId: string;
  status: OutreachEmailStatus;
  canApprove: boolean;
  canRetry: boolean;
}) {
  const t = useTranslations("admin.prospecting.email");
  const router = useRouter();
  const [pending, start] = useTransition();
  const decide = (decision: "approve" | "reject" | "retry", done: string) =>
    start(async () => {
      const result = await decideOutreachEmailAction(emailId, { decision });
      if (!result.ok) return void toast.error(result.message);
      toast.success(done);
      router.refresh();
    });

  return (
    <>
      {(status === "draft" || status === "to_review") && (
        <Button disabled={!canApprove || pending} onClick={() => decide("approve", t("approved"))}>
          <Check aria-hidden="true" />
          {t("approve")}
        </Button>
      )}
      {["draft", "to_review", "approved"].includes(status) && (
        <Button variant="secondary" disabled={pending} onClick={() => decide("reject", t("rejected"))}>
          <X aria-hidden="true" />
          {t("reject")}
        </Button>
      )}
      {canRetry && (
        <Button variant="secondary" disabled={pending} onClick={() => decide("retry", t("retried"))}>
          <RotateCcw aria-hidden="true" />
          {t("retry")}
        </Button>
      )}
    </>
  );
}
