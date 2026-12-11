import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/cn";

const TONES = {
  neutral: "bg-fg-subtle",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  info: "bg-info",
  brand: "bg-brand",
} as const;

export function StatusIndicator({
  tone = "neutral",
  label,
  className,
}: {
  tone?: keyof typeof TONES;
  label: ReactNode;
  className?: string;
}) {
  return (
    <span className={cn("text-fg inline-flex items-center gap-2 text-sm", className)}>
      <span aria-hidden="true" className={cn("size-2 rounded-full", TONES[tone])} />
      {label}
    </span>
  );
}

export function Separator({ className, ...props }: ComponentProps<"hr">) {
  return <hr className={cn("border-border border-0 border-t", className)} {...props} />;
}
