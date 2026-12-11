import { Card, Logo } from "@reffo/ui";
import type { ReactNode } from "react";

/** Centered layout for every authentication screen. */
export function AuthShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-8 px-4 py-10">
      <Logo />
      <Card className="w-full max-w-[420px] p-6 sm:p-8">{children}</Card>
      {footer && <div className="text-fg-muted text-sm">{footer}</div>}
    </main>
  );
}

export function AuthHeading({ title, subtitle }: { title: ReactNode; subtitle?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-col gap-1.5">
      <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
      {subtitle && <p className="text-fg-muted text-sm">{subtitle}</p>}
    </div>
  );
}
