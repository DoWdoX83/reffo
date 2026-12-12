"use client";

import type { PipelineStage } from "@reffo/types";
import { Select, toast } from "@reffo/ui";
import { useTranslations } from "next-intl";
import { useOptimistic, useTransition } from "react";
import { updateDealStageAction } from "./actions";

export function StageSelect({
  organizationId,
  dealId,
  stageId,
  stages,
  disabled,
}: {
  organizationId: string;
  dealId: string;
  stageId: string;
  stages: PipelineStage[];
  disabled?: boolean;
}) {
  const t = useTranslations("deals");
  const [, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(stageId);

  const change = (next: string) => {
    if (next === current) return;
    startTransition(async () => {
      setCurrent(next);
      const result = await updateDealStageAction(organizationId, dealId, next);
      if (!result.ok) toast.error(result.message);
      else toast.success(t("stageUpdated"));
    });
  };

  return (
    <Select
      value={current}
      onValueChange={change}
      disabled={disabled}
      className="h-9 w-44"
      options={stages.map((s) => ({ value: s.id, label: s.name }))}
    />
  );
}
