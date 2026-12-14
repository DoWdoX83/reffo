import type { ComponentProps } from "react";
import { cn } from "../lib/cn";

export const controlClasses =
  "w-full rounded-control border border-border-strong bg-surface px-3.5 text-base text-fg shadow-card sm:text-sm transition-[border-color,box-shadow] duration-150 placeholder:text-fg-subtle hover:border-fg-subtle focus-visible:border-brand focus-visible:ring-4 focus-visible:ring-brand/15 focus-visible:outline-none disabled:cursor-not-allowed disabled:bg-surface-muted disabled:opacity-70 aria-invalid:border-danger aria-invalid:focus-visible:ring-danger/15";

export function Input({ className, type = "text", ...props }: ComponentProps<"input">) {
  return <input type={type} className={cn(controlClasses, "h-10", className)} {...props} />;
}

export function Textarea({ className, rows = 4, ...props }: ComponentProps<"textarea">) {
  return (
    <textarea
      rows={rows}
      className={cn(controlClasses, "min-h-20 py-2.5 leading-relaxed", className)}
      {...props}
    />
  );
}
