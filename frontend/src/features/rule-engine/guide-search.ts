import type { CollectibleItem, GameBundle, TaskItem } from "@/types/game";
import type { GameProgressState } from "@/features/progress/types";
import { getTaskLinkedItems } from "./spoiler";

export function matchesQuery(query: string, ...fields: (string | undefined)[]) {
  const keyword = query.trim().toLowerCase();
  return !keyword || fields.some((field) => field?.toLowerCase().includes(keyword));
}

export function matchesPoint(bundle: GameBundle, entry: CollectibleItem, query: string) {
  if (!query.trim()) return true;
  const area = bundle.areas.find((a) => a.key === entry.areaKey);
  return matchesQuery(
    query,
    entry.title,
    entry.englishTitle,
    entry.typeLabel,
    entry.hint,
    area?.title,
    area?.englishTitle,
    bundle.categories.find((c) => c.key === entry.categoryKey)?.title,
    bundle.chapters.find((c) => c.key === entry.chapterKey)?.title
  );
}

export function matchesTask(
  bundle: GameBundle,
  progress: GameProgressState,
  task: TaskItem,
  query: string
) {
  return (
    matchesQuery(query, task.title, task.introduction, task.rulePayload?.preCheckAlert?.label) ||
    getTaskLinkedItems(bundle, progress, task).some((item) =>
      matchesQuery(query, item.title, item.typeLabel)
    )
  );
}
