import type { CollectibleItem, GameBundle, TaskItem } from "@/types/game";
import type { GameProgressState } from "@/features/progress/types";
import { getLinkedImpact } from "./linked-impact";

export interface CollectibleTypeMeta {
  label: string;
  badgeClass: string;
}

const CATEGORY_STYLE_MAP: Record<string, CollectibleTypeMeta> = {
  reading: { label: "读物/书籍", badgeClass: "bg-sky-500/20 text-sky-200 border border-sky-400/30" },
  meditation: { label: "冥想地点", badgeClass: "bg-teal-500/20 text-teal-200 border border-teal-400/30" },
  apparel: { label: "服饰/配饰", badgeClass: "bg-pink-500/20 text-pink-200 border border-pink-400/30" },
  weapon: { label: "武器变体", badgeClass: "bg-orange-500/20 text-orange-200 border border-orange-400/30" },
  item: { label: "特殊道具", badgeClass: "bg-amber-500/20 text-amber-200 border border-amber-400/30" },
  exploration: { label: "探索/奖杯物", badgeClass: "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30" },
  cards: { label: "收藏卡", badgeClass: "bg-indigo-500/20 text-indigo-200 border border-indigo-400/30" },
  scanning: { label: "扫描图鉴", badgeClass: "bg-cyan-500/20 text-cyan-200 border border-cyan-400/30" },
  activities: { label: "活动/挑战", badgeClass: "bg-violet-500/20 text-violet-200 border border-violet-400/30" },
  skulls: { label: "黄金骷髅蜘蛛", badgeClass: "bg-amber-500/20 text-amber-200 border border-amber-400/30" },
  hearts: { label: "心之碎片", badgeClass: "bg-rose-500/20 text-rose-200 border border-rose-400/30" },
  bottles: { label: "空瓶", badgeClass: "bg-sky-500/20 text-sky-200 border border-sky-400/30" },
  poes: { label: "大魄", badgeClass: "bg-violet-500/20 text-violet-200 border border-violet-400/30" },
  fairies: { label: "大妖精泉", badgeClass: "bg-pink-500/20 text-pink-200 border border-pink-400/30" },
  upgrades: { label: "容量/装备升级", badgeClass: "bg-emerald-500/20 text-emerald-200 border border-emerald-400/30" },
  songs: { label: "乐曲", badgeClass: "bg-indigo-500/20 text-indigo-200 border border-indigo-400/30" },
  thoughts: { label: "妖精思念", badgeClass: "bg-teal-500/20 text-teal-200 border border-teal-400/30" },
};

/**
 * 解析收集品明确的类型名称与展示样式（优先使用条目自身 typeLabel，其次回退分类名）
 */
export function getCollectibleTypeMeta(
  bundle: GameBundle,
  entry: CollectibleItem
): CollectibleTypeMeta {
  const cat = bundle.categories.find((c) => c.key === entry.categoryKey);
  const preset = CATEGORY_STYLE_MAP[entry.categoryKey];
  const label = entry.typeLabel?.trim() || cat?.title || preset?.label || "收集品";
  const badgeClass =
    preset?.badgeClass || "bg-white/12 text-slate-200 border border-white/15";
  return { label, badgeClass };
}

export interface LinkedProgressItem {
  key: string;
  impact: ReturnType<typeof getLinkedImpact>;
  kind: "collectible" | "egg" | "task";
  title: string;
  typeLabel: string;
  hint?: string;
  checked: boolean;
  collectible?: CollectibleItem;
  task?: TaskItem;
  eggProgressKey?: string;
}

/**
 * 将 key（可能是收集品、彩蛋 progressKey/key 或支线任务 key）解析为可直接勾选的统一结构
 */
export function resolveLinkedProgressItem(
  bundle: GameBundle,
  progress: GameProgressState,
  key: string
): LinkedProgressItem | null {
  const col = bundle.collectibles.find((c) => c.key === key);
  if (col) {
    const typeMeta = getCollectibleTypeMeta(bundle, col);
    const area = bundle.areas.find((a) => a.key === col.areaKey);
    const checked =
      progress.checkedCollectibles[col.key] === true ||
      progress.checkedEggs[col.key] === true ||
      (col.abilityKey ? progress.capabilities[col.abilityKey] === true : false);
    const locationPrefix = area ? `[${area.title}] ` : "";
    return {
      key: col.key,
      impact: getLinkedImpact(bundle, key),
      kind: "collectible",
      title: col.title || typeMeta.label,
      typeLabel: typeMeta.label,
      hint: col.hint ? `${locationPrefix}${col.hint}` : area ? `地区：${area.title}` : undefined,
      checked,
      collectible: col,
    };
  }

  const egg = bundle.eggs.find((e) => e.key === key || e.progressKey === key);
  if (egg) {
    const pKey = egg.progressKey || egg.key;
    const checked =
      progress.checkedEggs[pKey] === true || progress.checkedCollectibles[pKey] === true;
    return {
      key: pKey,
      impact: getLinkedImpact(bundle, key),
      kind: "egg",
      title: egg.title,
      typeLabel: egg.status === "limited" ? "限时彩蛋" : "彩蛋任务",
      hint: egg.reward ? `奖励：${egg.reward}${egg.deadline ? `；时机：${egg.deadline}` : ""}` : egg.deadline,
      checked,
      eggProgressKey: pKey,
    };
  }

  const task = bundle.tasks.find((t) => t.key === key);
  if (task) {
    const checked = progress.checkedTasks[task.key] === true;
    return {
      key: task.key,
      impact: getLinkedImpact(bundle, key),
      kind: "task",
      title: task.title,
      typeLabel: task.isMissable ? "易错过支线" : task.taskType === "stranger" ? "陌生人线" : "关联任务",
      hint: task.hint || task.introduction,
      checked,
      task,
    };
  }

  return null;
}

/**
 * 收集单个任务关联的全部可勾选条目（去重合并 preCheckAlert.points / linkedCollectibleKeys / linkedEggKeys）
 */
export function getTaskLinkedItems(
  bundle: GameBundle,
  progress: GameProgressState,
  task: TaskItem
): LinkedProgressItem[] {
  const keys: string[] = [];
  const seen = new Set<string>();
  const addKey = (k: string) => {
    if (!k || k === task.key || seen.has(k)) return;
    seen.add(k);
    keys.push(k);
  };

  for (const k of task.rulePayload?.preCheckAlert?.points || []) addKey(k);
  for (const k of task.rulePayload?.linkedCollectibleKeys || []) addKey(k);
  for (const k of task.rulePayload?.linkedEggKeys || []) {
    const egg = bundle.eggs.find((e) => e.key === k || e.progressKey === k);
    addKey(egg ? egg.progressKey || egg.key : k);
  }

  const items: LinkedProgressItem[] = [];
  for (const k of keys) {
    const resolved = resolveLinkedProgressItem(bundle, progress, k);
    if (resolved) items.push(resolved);
  }
  return items;
}

export interface SpoilerContext {
  enabled: boolean;
  isOcarina: boolean;
  maxReachedChapterIndex: number;
  chapterIndexMap: Map<string, number>;
  isChapterSpoilerLocked: (chapterKey?: string) => boolean;
}

/**
 * 计算当前存档的防剧透边界（默认开启，仅当 preferences.spoilerFree === false 时关闭）
 */
export function getSpoilerContext(
  bundle: GameBundle,
  progress: GameProgressState
): SpoilerContext {
  const enabled = progress.preferences?.spoilerFree !== false;
  const isOcarina = bundle.game.ruleMeta?.engine === "zelda-oot";
  const mainChapters = bundle.chapters.filter((c) => c.kind !== "side");
  const chapterIndexMap = new Map(mainChapters.map((c, idx) => [c.key, idx]));

  let maxReached = 0;
  const curIdx = chapterIndexMap.get(progress.currentChapter);
  if (typeof curIdx === "number" && curIdx > maxReached) {
    maxReached = curIdx;
  }

  for (const passedKey of progress.passedChapters || []) {
    const idx = chapterIndexMap.get(passedKey);
    if (typeof idx === "number") {
      maxReached = Math.max(maxReached, Math.min(mainChapters.length - 1, idx + 1));
    }
  }

  for (const task of bundle.tasks || []) {
    if (progress.checkedTasks?.[task.key] === true) {
      const idx = chapterIndexMap.get(task.chapterKey);
      if (typeof idx === "number" && idx > maxReached) {
        maxReached = idx;
      }
    }
  }

  // 若当前最高到达章节的主线任务已全部勾选，自动解锁下一章
  const curChapterKey = mainChapters[maxReached]?.key;
  if (curChapterKey && maxReached < mainChapters.length - 1) {
    const storyInChapter = (bundle.tasks || []).filter(
      (t) => t.chapterKey === curChapterKey && t.taskType === "story"
    );
    if (
      storyInChapter.length > 0 &&
      storyInChapter.every((t) => progress.checkedTasks?.[t.key] === true)
    ) {
      maxReached = Math.min(mainChapters.length - 1, maxReached + 1);
    }
  }

  const isChapterSpoilerLocked = (chapterKey?: string): boolean => {
    if (!enabled || isOcarina || !chapterKey) return false;
    const idx = chapterIndexMap.get(chapterKey);
    if (typeof idx !== "number") return false;
    return idx > maxReached;
  };

  return {
    enabled,
    isOcarina,
    maxReachedChapterIndex: maxReached,
    chapterIndexMap,
    isChapterSpoilerLocked,
  };
}
