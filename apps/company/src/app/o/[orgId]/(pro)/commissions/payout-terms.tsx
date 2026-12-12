"use client";

import type { CommissionFeeSchedule } from "@reffo/types";
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
  Field,
  Select,
  toast,
} from "@reffo/ui";
import { collectionFeeMinor, formatMoney } from "@reffo/utils";
import { Check, Pencil } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState, useTransition, type ReactNode } from "react";
import { setCollectionDayAction } from "./actions";

export const COLLECTION_DAYS = Array.from({ length: 28 }, (_, i) => i + 1);

const DAY_OPTIONS = COLLECTION_DAYS.map((d) => ({ value: String(d), label: String(d) }));

const EXAMPLE_PARTNERS_MINOR = [100000, 20000];

/** Every term of the payout mode via reffo, with the published fees. */
export function PayoutTermsContent({
  schedule,
  day,
}: {
  schedule: CommissionFeeSchedule;
  day: number;
}) {
  const t = useTranslations("commissions.terms");
  const money = (minor: number) => formatMoney(minor, schedule.currency);
  const rate = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 2 }).format(
    schedule.partnerRateBps / 100,
  );
  const example = collectionFeeMinor(EXAMPLE_PARTNERS_MINOR, schedule);
  const strong = (chunks: ReactNode) => <strong className="text-fg font-semibold">{chunks}</strong>;

  const section = (key: string, body: ReactNode) => (
    <section key={key} className="flex flex-col gap-1.5">
      <h3 className="text-fg text-sm font-semibold">{t(`${key}.title`)}</h3>
      {body}
    </section>
  );

  return (
    <div className="text-fg-muted flex flex-col gap-5 text-sm leading-relaxed">
      {section("how", <p>{t.rich("how.body", { day, strong })}</p>)}
      {section(
        "fees",
        <>
          <p>{t("fees.intro")}</p>
          <p className="border-border bg-surface-muted rounded-control border p-3">
            {t.rich("fees.partner", {
              rate,
              minimum: money(schedule.partnerMinMinor),
              strong,
            })}
          </p>
          <p>
            {t("fees.example", {
              first: money(EXAMPLE_PARTNERS_MINOR[0]!),
              second: money(EXAMPLE_PARTNERS_MINOR[1]!),
              fee: money(example),
            })}
          </p>
          <p>{t.rich("fees.notes", { strong })}</p>
        </>,
      )}
      {section("mandate", <p>{t("mandate.body")}</p>)}
      {section("partners", <p>{t("partners.body")}</p>)}
      {section("delays", <p>{t("delays.body")}</p>)}
      {section("failures", <p>{t("failures.body")}</p>)}
      {section("disputes", <p>{t.rich("disputes.body", { strong })}</p>)}
      {section("statements", <p>{t("statements.body")}</p>)}
      {section("changes", <p>{t("changes.body")}</p>)}
      {section("final", <p>{t.rich("final.body", { strong })}</p>)}
    </div>
  );
}

/**
 * Terms to read before choosing "via reffo": the consent box unlocks once scrolled to
 * the end, and the choice is impossible without it.
 */
export function PayoutTermsDialog({
  open,
  onOpenChange,
  schedule,
  initialDay,
  pending,
  error,
  onAccept,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  schedule: CommissionFeeSchedule;
  initialDay: number;
  pending: boolean;
  error: string | null;
  onAccept: (input: { termsVersion: string; collectionDay: number }) => void;
}) {
  const t = useTranslations("commissions.terms");
  const tCommon = useTranslations("common");
  const [day, setDay] = useState(initialDay);
  const [readToEnd, setReadToEnd] = useState(false);
  const [accepted, setAccepted] = useState(false);

  return (
    <Dialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <DialogContent className="max-h-[min(48rem,calc(100dvh-2rem))] max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>{t("description")}</DialogDescription>
        </DialogHeader>
        <div
          className="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-6 py-3"
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollTop + el.clientHeight >= el.scrollHeight - 24) setReadToEnd(true);
          }}
          ref={(el) => {
            if (el && el.scrollHeight <= el.clientHeight + 24) setReadToEnd(true);
          }}
        >
          <Field label={t("day.label")} hint={t("day.hint")}>
            <Select
              value={String(day)}
              onValueChange={(v) => setDay(Number(v))}
              options={DAY_OPTIONS}
              renderValue={(v) => t("day.option", { day: Number(v) })}
            />
          </Field>
          <PayoutTermsContent schedule={schedule} day={day} />
          <label className="border-border flex items-start gap-3 border-t pt-4 text-sm">
            <Checkbox
              checked={accepted}
              disabled={!readToEnd || pending}
              onCheckedChange={(v) => setAccepted(v === true)}
              className="mt-0.5"
            />
            <span className={readToEnd ? "text-fg" : "text-fg-subtle"}>{t("consent")}</span>
          </label>
          {!readToEnd && <p className="text-fg-subtle text-xs">{t("scrollHint")}</p>}
          {error && <Alert tone="danger">{error}</Alert>}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            {tCommon("cancel")}
          </Button>
          <Button
            onClick={() => onAccept({ termsVersion: schedule.termsVersion, collectionDay: day })}
            disabled={!accepted || !readToEnd}
            loading={pending}
          >
            {t("submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Read-only terms, reachable after the choice. */
export function PayoutTermsLink({
  schedule,
  day,
}: {
  schedule: CommissionFeeSchedule;
  day: number;
}) {
  const t = useTranslations("commissions.terms");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="link" size="sm" className="h-auto p-0" onClick={() => setOpen(true)}>
        {t("view")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[min(48rem,calc(100dvh-2rem))] max-w-2xl">
          <DialogHeader>
            <DialogTitle>{t("title")}</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto px-6 pb-6">
            <PayoutTermsContent schedule={schedule} day={day} />
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Day of the month of the commission debit, editable at any time. */
export function CollectionDaySelect({
  organizationId,
  day,
  next,
  canManage,
}: {
  organizationId: string;
  day: number;
  next: { day: number; from: string } | null;
  canManage: boolean;
}) {
  const t = useTranslations("commissions.terms.day");
  const format = useFormatter();
  const router = useRouter();
  const [value, setValue] = useState(next?.day ?? day);
  const [pending, startTransition] = useTransition();

  const change = (chosen: number) => {
    const previous = value;
    setValue(chosen);
    startTransition(async () => {
      const result = await setCollectionDayAction(organizationId, chosen);
      if (!result.ok) {
        setValue(previous);
        toast.error(result.message);
        return;
      }
      toast.success(chosen === day ? t("restored", { day }) : t("saved", { day: chosen }));
      router.refresh();
    });
  };

  const sentence = t.rich("sentence", {
    day: value,
    strong: (chunks) => <strong className="text-fg font-medium">{chunks}</strong>,
  });

  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      {canManage ? (
        <DropdownMenu>
          <DropdownMenuTrigger
            disabled={pending}
            aria-label={t("edit")}
            className="text-fg-muted hover:text-fg focus-visible:ring-brand/40 rounded-control group -mx-1.5 inline-flex items-center gap-2 px-1.5 py-1 transition-colors focus-visible:ring-2 focus-visible:outline-none disabled:opacity-60"
          >
            <span>{sentence}</span>
            <Pencil
              className="text-fg-subtle group-hover:text-fg size-3.5 transition-colors"
              aria-hidden="true"
            />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start" className="max-h-72 min-w-36 overflow-y-auto">
            <DropdownMenuLabel>{t("label")}</DropdownMenuLabel>
            {COLLECTION_DAYS.map((d) => (
              <DropdownMenuItem
                key={d}
                onSelect={() => d !== value && change(d)}
                className="justify-between"
              >
                {d}
                {d === value && <Check className="!text-primary-fg-soft" aria-hidden="true" />}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      ) : (
        <span className="text-fg-muted">{sentence}</span>
      )}
      {next && (
        <span className="text-fg-muted">
          {t("scheduled", {
            month: format.dateTime(new Date(`${next.from}T00:00:00Z`), {
              month: "long",
              year: "numeric",
              timeZone: "UTC",
            }),
            current: day,
          })}
        </span>
      )}
    </div>
  );
}
