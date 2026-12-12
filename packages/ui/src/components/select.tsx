"use client";

import { Check, ChevronDown } from "lucide-react";
import { Select as SelectPrimitive } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/cn";
import { useFieldControl } from "./field";
import { controlClasses } from "./input";

export type SelectOption = { value: string; label: string; disabled?: boolean };

type SelectProps = Omit<ComponentProps<typeof SelectPrimitive.Root>, "children"> & {
  options: SelectOption[];
  placeholder?: string;
  /** Trigger content for the selected value, when it differs from the option label. */
  renderValue?: (value: string) => ReactNode;
  id?: string;
  className?: string;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};

/** Accessible single select (Radix). Works with Field for label/error wiring. */
export function Select({
  options,
  placeholder,
  renderValue,
  id,
  className,
  ...props
}: SelectProps) {
  const { "aria-invalid": invalid, "aria-describedby": describedBy, ...root } = props;
  const field = useFieldControl();
  return (
    <SelectPrimitive.Root {...root}>
      <SelectPrimitive.Trigger
        id={id ?? field?.id}
        aria-invalid={invalid ?? field?.["aria-invalid"]}
        aria-describedby={describedBy ?? field?.["aria-describedby"]}
        className={cn(
          controlClasses,
          "data-[placeholder]:text-fg-subtle flex h-10 items-center justify-between gap-2 text-left",
          className,
        )}
      >
        <SelectPrimitive.Value placeholder={placeholder}>
          {renderValue && root.value ? renderValue(root.value) : undefined}
        </SelectPrimitive.Value>
        <SelectPrimitive.Icon>
          <ChevronDown className="text-fg-subtle size-4" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="rounded-control border-border bg-surface shadow-raised data-[state=open]:animate-scale-in z-50 max-h-72 min-w-[var(--radix-select-trigger-width)] overflow-hidden border"
        >
          <SelectPrimitive.Viewport className="p-1">
            {options.map((o) => (
              <SelectPrimitive.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className="data-[highlighted]:bg-surface-muted relative flex cursor-default items-center rounded-[8px] py-2 pr-8 pl-2.5 text-sm outline-none select-none data-[disabled]:opacity-50"
              >
                <SelectPrimitive.ItemText>{o.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute right-2.5">
                  <Check className="text-primary-fg-soft size-4" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
