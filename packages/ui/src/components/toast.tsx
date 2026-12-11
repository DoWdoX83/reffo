"use client";

import { Toaster as SonnerToaster } from "sonner";

export { toast } from "sonner";

export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast: "!rounded-control !border-border !bg-surface !text-fg !shadow-raised !font-sans",
          description: "!text-fg-muted",
          error: "!text-danger-fg",
          success: "!text-success-fg",
        },
      }}
    />
  );
}
