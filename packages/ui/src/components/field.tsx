"use client";

import {
  cloneElement,
  createContext,
  isValidElement,
  useContext,
  useId,
  type ComponentProps,
  type ReactElement,
  type ReactNode,
} from "react";
import { cn } from "../lib/cn";

type FieldControlProps = { id: string; "aria-invalid"?: boolean; "aria-describedby"?: string };

const FieldControlContext = createContext<FieldControlProps | null>(null);

/**
 * Accessibility wiring of the enclosing Field, for controls rendered through a wrapper
 * (e.g. react-hook-form's Controller) that would not forward injected props.
 */
export function useFieldControl() {
  return useContext(FieldControlContext);
}

export function Label({ className, ...props }: ComponentProps<"label">) {
  return <label className={cn("text-fg text-sm font-medium", className)} {...props} />;
}

type FieldProps = {
  label: ReactNode;
  /** A single form control; id / aria-* wiring is injected. */
  children: ReactElement<Record<string, unknown>>;
  hint?: ReactNode;
  error?: string;
  optional?: boolean;
  className?: string;
  /** Extra content aligned right of the label (e.g. "Mot de passe oublié ?"). */
  aside?: ReactNode;
};

/** Label + control + hint/error, with accessible associations. */
export function Field({ label, children, hint, error, optional, className, aside }: FieldProps) {
  const generated = useId();
  const id = (children.props.id as string | undefined) ?? generated;
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ") || undefined;
  const control: FieldControlProps = {
    id,
    "aria-invalid": error ? true : undefined,
    "aria-describedby": describedBy,
  };

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <Label htmlFor={id}>
          {label}
          {optional && <span className="text-fg-muted ml-1 font-normal">(facultatif)</span>}
        </Label>
        {aside}
      </div>
      <FieldControlContext.Provider value={control}>
        {isValidElement(children) ? cloneElement(children, control) : children}
      </FieldControlContext.Provider>
      {hint && !error && (
        <p id={hintId} className="text-fg-muted text-xs">
          {hint}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-danger-fg text-xs font-medium">
          {error}
        </p>
      )}
    </div>
  );
}
