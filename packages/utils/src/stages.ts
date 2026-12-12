type StageEvent = { stageName: string; stageCategory: string; at: string };

const RANK: Record<string, number> = { new: 0, in_progress: 1, won: 2, completed: 3 };

/**
 * Turns a stage-change log into a progression: the stages reached before the current one
 * (once each, in pipeline order, dated by their first entry), then the current stage.
 * Going back to an earlier stage drops the later ones.
 */
export function stageProgression<T extends StageEvent>(
  history: T[],
): { previous: T[]; current: T | null } {
  const current = history.at(-1) ?? null;
  if (!current) return { previous: [], current: null };

  const ceiling = current.stageCategory === "lost" ? Infinity : (RANK[current.stageCategory] ?? 0);
  const firstReached = new Map<string, T>();
  for (const event of history.slice(0, -1)) {
    if (event.stageCategory === "lost" || event.stageName === current.stageName) continue;
    if ((RANK[event.stageCategory] ?? 0) >= ceiling) continue;
    if (!firstReached.has(event.stageName)) firstReached.set(event.stageName, event);
  }
  const previous = [...firstReached.values()].sort(
    (a, b) =>
      (RANK[a.stageCategory] ?? 0) - (RANK[b.stageCategory] ?? 0) || a.at.localeCompare(b.at),
  );
  return { previous, current };
}
