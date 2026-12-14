"use client";

import type { ApiErrorBody, PartnerBankAccount } from "@reffo/types";
import { Alert, Button, Field, cn, toast } from "@reffo/ui";
import { BANK_DOCUMENT_MAX_BYTES, BANK_DOCUMENT_TYPES } from "@reffo/validation";
import { FileText, RefreshCw, Upload } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

/** Partner RIB for companies paying off-platform: just the uploaded RIB document. */
export function BankAccountForm({ account }: { account: PartnerBankAccount | null }) {
  const t = useTranslations("partnerPayments.bank");
  const tCommon = useTranslations("common");
  const tErrors = useTranslations("errors");
  const format = useFormatter();
  const router = useRouter();
  const [editing, setEditing] = useState(account === null);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (account && !editing) {
    return (
      <div className="rounded-control border-border bg-surface-muted flex flex-wrap items-center gap-3 border p-4 text-sm">
        <FileText className="text-fg-muted size-5 shrink-0" aria-hidden="true" />
        <div className="flex min-w-40 flex-1 flex-col gap-0.5">
          <a
            href="/payments/rib"
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary truncate font-medium hover:underline"
          >
            {account.documentName}
          </a>
          <span className="text-fg-muted text-xs">
            {t("updatedOn", {
              date: format.dateTime(new Date(account.updatedAt), {
                dateStyle: "long",
              }),
            })}
          </span>
        </div>
        <Button variant="secondary" size="sm" onClick={() => setEditing(true)}>
          <RefreshCw aria-hidden="true" />
          {t("replace")}
        </Button>
      </div>
    );
  }

  const pickFile = (picked: File | null) => {
    setFile(picked);
    if (picked && !(BANK_DOCUMENT_TYPES as readonly string[]).includes(picked.type)) {
      setFileError(t("fileType"));
    } else if (picked && picked.size > BANK_DOCUMENT_MAX_BYTES) {
      setFileError(t("fileSize"));
    } else {
      setFileError(null);
    }
  };

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) {
      setFileError(t("fileRequired"));
      return;
    }
    if (fileError) return;
    setError(null);

    startTransition(async () => {
      const body = new FormData();
      body.set("file", file);
      try {
        const response = await fetch("/bff/v1/partner/bank-account", {
          method: "PUT",
          body,
          headers: { "X-Reffo-Bff": "1" },
          credentials: "same-origin",
        });
        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as ApiErrorBody | null;
          const detail = payload?.error.details?.find((d) => d.path === "file");
          if (detail) {
            setFileError(detail.message);
          } else {
            setError(
              response.status < 500 && payload?.error.message
                ? payload.error.message
                : tErrors("generic"),
            );
          }
          return;
        }
      } catch {
        setError(tErrors("generic"));
        return;
      }
      setEditing(false);
      setFile(null);
      toast.success(t("saved"));
      router.refresh();
    });
  };

  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-4">
      {error && <Alert tone="danger">{error}</Alert>}
      <Field label={t("document")} hint={t("fileHint")} error={fileError ?? undefined}>
        <Dropzone file={file} invalid={Boolean(fileError)} disabled={pending} onPick={pickFile} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={pending}>
          {t("save")}
        </Button>
        {account && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setEditing(false);
              setFile(null);
              setFileError(null);
            }}
            disabled={pending}
          >
            {tCommon("cancel")}
          </Button>
        )}
      </div>
    </form>
  );
}

function Dropzone({
  file,
  invalid,
  disabled,
  onPick,
  ...control
}: {
  file: File | null;
  invalid: boolean;
  disabled: boolean;
  onPick: (file: File | null) => void;
  id?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
}) {
  const t = useTranslations("partnerPayments.bank.dropzone");
  const [dragging, setDragging] = useState(false);

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        if (!disabled) onPick(e.dataTransfer.files?.[0] ?? null);
      }}
      className={cn(
        "rounded-control flex flex-col items-center justify-center gap-2 border border-dashed px-4 py-6 text-center text-sm transition-colors",
        "focus-within:ring-brand/40 focus-within:ring-2",
        dragging ? "border-brand bg-brand/5" : "border-border hover:bg-surface-muted",
        invalid && "border-danger",
        disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer",
      )}
    >
      <input
        {...control}
        type="file"
        accept="application/pdf,image/png,image/jpeg"
        onChange={(e) => onPick(e.target.files?.[0] ?? null)}
        disabled={disabled}
        className="sr-only"
      />
      {file ? (
        <>
          <FileText className="text-fg-muted size-6" aria-hidden="true" />
          <span className="max-w-full truncate font-medium">{file.name}</span>
          <span className="text-primary text-xs font-medium">{t("change")}</span>
        </>
      ) : (
        <>
          <Upload className="text-fg-muted size-6" aria-hidden="true" />
          <span>
            <span className="text-primary font-medium">{t("choose")}</span>{" "}
            <span className="text-fg-muted">{t("drag")}</span>
          </span>
        </>
      )}
    </label>
  );
}
