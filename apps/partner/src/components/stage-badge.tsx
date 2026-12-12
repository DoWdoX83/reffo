import type { StageCategory } from "@reffo/types";
import { Badge, type BadgeTone } from "@reffo/ui";

const STAGE_TONES: Record<StageCategory, BadgeTone> = {
  new: "accent",
  in_progress: "accent",
  won: "info",
  completed: "success",
  lost: "danger",
};

export function StageBadge({ name, category }: { name: string; category: StageCategory }) {
  return <Badge tone={STAGE_TONES[category]}>{name}</Badge>;
}
