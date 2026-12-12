import type { SVGProps } from "react";
import { cn } from "../lib/cn";

/** Two interlocking links: the partner (red) and the company (ink). */
export function LogoMark({ className, ...props }: SVGProps<SVGSVGElement>) {
  return (
    <svg
      viewBox="-3 0 54 40"
      fill="none"
      aria-hidden="true"
      className={cn("h-7 w-auto", className)}
      {...props}
    >
      <path
        d="M20.5 26.5 13 34a7.07 7.07 0 0 1-10-10l9-9a7.07 7.07 0 0 1 10 0"
        stroke="var(--color-fg, #141625)"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path
        d="M27.5 13.5 35 6a7.07 7.07 0 0 1 10 10l-9 9a7.07 7.07 0 0 1-10 0"
        stroke="var(--color-brand, #FF3F5E)"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path
        d="M17 23 31 9"
        stroke="var(--color-brand, #FF3F5E)"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
      <path
        d="M17 31 31 17"
        stroke="var(--color-fg, #141625)"
        strokeWidth="6.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

type LogoProps = {
  className?: string;
  /** Hide the wordmark (collapsed sidebar, favicons). */
  markOnly?: boolean;
};

export function Logo({ className, markOnly }: LogoProps) {
  return (
    <span
      role="img"
      aria-label="reffo."
      className={cn("text-fg inline-flex items-center gap-2", className)}
    >
      <LogoMark />
      {!markOnly && (
        <span
          aria-hidden="true"
          className="text-[1.45rem] leading-none font-extrabold tracking-[-0.04em]"
        >
          reffo<span className="text-brand">.</span>
        </span>
      )}
    </span>
  );
}
