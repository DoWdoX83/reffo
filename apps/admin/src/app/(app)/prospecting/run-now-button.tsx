"use client";

import { Button, toast } from "@reffo/ui";
import { Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { runProspectingNowAction } from "@/lib/prospecting-actions";

export function RunNowButton({ disabled }: { disabled?: boolean }) {
  const t = useTranslations("admin.prospecting.overview");
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="secondary"
      loading={pending}
      disabled={disabled}
      onClick={() =>
        start(async () => {
          const result = await runProspectingNowAction();
          if (!result.ok) return void toast.error(result.message);
          if (result.data.skipped) toast.info(t("skipped"));
          else if (result.data.error) toast.error(result.data.error);
          else if (result.data.status === "skipped") {
            toast.info(t("notRun", { reason: String(result.data.summary?.reason ?? "") }));
          }
          else toast.success(t("ran"));
          router.refresh();
        })
      }
    >
      <Play aria-hidden="true" />
      {t("runNow")}
    </Button>
  );
}
