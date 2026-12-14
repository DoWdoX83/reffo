import type { CurrencyCode } from "@reffo/types";
import { Card, CardTitle, cn } from "@reffo/ui";
import { formatMoneyShort } from "@reffo/utils";
import { getTranslations } from "next-intl/server";

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const SEGMENTS = [
  { key: "paid", color: "var(--color-brand)" },
  { key: "toPay", color: "color-mix(in srgb, var(--color-brand) 55%, white)" },
  { key: "pending", color: "color-mix(in srgb, var(--color-brand) 25%, white)" },
] as const;

export async function CommissionsDonut({
  paidMinor,
  toPayMinor,
  pendingMinor,
  currency,
  redacted,
}: {
  redacted?: boolean;
  paidMinor: number;
  toPayMinor: number;
  pendingMinor: number;
  currency: CurrencyCode;
}) {
  const t = await getTranslations("dashboard.commissions");
  const values = { paid: paidMinor, toPay: toPayMinor, pending: pendingMinor };
  const total = paidMinor + toPayMinor + pendingMinor;
  const percent = (v: number) => (total ? Math.round((v / total) * 100) : 0);

  let offset = 0;
  const arcs = SEGMENTS.map((segment) => {
    const length = total ? (values[segment.key] / total) * CIRCUMFERENCE : 0;
    const arc = { ...segment, length, offset };
    offset += length;
    return arc;
  });

  return (
    <Card className="flex flex-col gap-6 p-5">
      <CardTitle>{t("title")}</CardTitle>
      <div className="flex flex-col items-center gap-6 sm:flex-row xl:flex-col 2xl:flex-row">
        <div className="relative size-44 shrink-0">
          <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden="true">
            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              strokeWidth="12"
              stroke="var(--color-surface-muted)"
            />
            {arcs.map(
              (arc) =>
                arc.length > 0 && (
                  <circle
                    key={arc.key}
                    cx="50"
                    cy="50"
                    r={RADIUS}
                    fill="none"
                    strokeWidth="12"
                    stroke={arc.color}
                    strokeDasharray={`${arc.length} ${CIRCUMFERENCE - arc.length}`}
                    strokeDashoffset={-arc.offset}
                  />
                ),
            )}
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
            <span
              className={cn(
                "tabular text-xl font-semibold tracking-tight",
                redacted && "blur-[6px] select-none",
              )}
              aria-hidden={redacted || undefined}
            >
              {formatMoneyShort(total, currency)}
            </span>
            <span className="text-fg-muted text-xs">{t("total")}</span>
          </div>
        </div>

        {total === 0 ? (
          <p className="text-fg-muted text-sm">{t("empty")}</p>
        ) : (
          <ul className="flex w-full flex-col gap-4">
            {SEGMENTS.map((segment) => (
              <li key={segment.key} className="flex items-start justify-between gap-3 text-sm">
                <span className="flex items-start gap-2.5">
                  <span
                    className="mt-1 size-2.5 shrink-0 rounded-full"
                    style={{ background: segment.color }}
                    aria-hidden="true"
                  />
                  <span className="flex flex-col">
                    <span className="font-medium">{t(segment.key)}</span>
                    <span
                      className={cn("text-fg-muted tabular", redacted && "blur-[5px] select-none")}
                      aria-hidden={redacted || undefined}
                    >
                      {formatMoneyShort(values[segment.key], currency)}
                    </span>
                  </span>
                </span>
                <span
                  className={cn("text-fg-muted tabular", redacted && "blur-[5px] select-none")}
                  aria-hidden={redacted || undefined}
                >
                  {percent(values[segment.key])} %
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Card>
  );
}
