import type {
  AreaItem,
  CategoryItem,
  ChapterItem,
  CollectibleItem,
  GameBundle,
  TaskItem,
} from "@/types/game";
import type { GameProgressState } from "@/features/progress/types";

export interface AreaStats {
  total: number;
  ready: CollectibleItem[];
  done: CollectibleItem[];
  locked: number;
  otherAge: number;
}

export interface ReviewProgress {
  done: number;
  total: number;
}

export function createRuleEvaluator(bundle: GameBundle, progress: GameProgressState) {
  const isOcarina = bundle.game.ruleMeta?.engine === "zelda-oot";
  const form = progress.stateAxes?.form === "a" ? "a" : "c";

  const mainChapters = bundle.chapters.filter((c) => c.kind !== "side");
  const mainPositions = new Map(mainChapters.map((c, idx) => [c.key, idx]));
  const areasByKey = new Map(bundle.areas.map((a) => [a.key, a]));
  const collectiblesByKey = new Map(bundle.collectibles.map((c) => [c.key, c]));
  const categoriesByKey = new Map(bundle.categories.map((c) => [c.key, c]));

  const entriesByArea = new Map<string, CollectibleItem[]>();
  for (const area of bundle.areas) {
    entriesByArea.set(area.key, []);
  }
  for (const col of bundle.collectibles) {
    const list = entriesByArea.get(col.areaKey || "");
    if (list) list.push(col);
  }

  // 构建 grantsByGear 索引：capabilityKey -> grantingTaskKeys[]
  const grantsByCapability = new Map<string, string[]>();
  for (const task of bundle.tasks) {
    const grants = task.rulePayload?.grants;
    if (Array.isArray(grants)) {
      for (const capKey of grants) {
        const list = grantsByCapability.get(capKey) || [];
        list.push(task.key);
        grantsByCapability.set(capKey, list);
      }
    }
  }

  const plantedBeanAbilities = bundle.collectibles
    .filter((c) => c.categoryKey === "beans" && c.abilityKey)
    .map((c) => c.abilityKey as string);

  function hasRouteGrant(capKey: string): boolean {
    return grantsByCapability.get(capKey)?.some((tKey) => progress.checkedTasks[tKey] === true) ?? false;
  }

  function hasPlantedBeans(): boolean {
    return plantedBeanAbilities.some((ab) => progress.capabilities[ab] === true);
  }

  function collectionDone(entry: CollectibleItem): boolean {
    if (isOcarina && entry.abilityKey) {
      return known(entry.abilityKey);
    }
    return progress.checkedCollectibles[entry.key] === true;
  }

  const countCache = new Map<string, number>();
  function collectedCount(categoryKey: string): number {
    if (countCache.has(categoryKey)) return countCache.get(categoryKey)!;
    const count = bundle.collectibles.filter(
      (c) => c.categoryKey === categoryKey && collectionDone(c)
    ).length;
    countCache.set(categoryKey, count);
    return count;
  }

  function hasFiveHearts(): boolean {
    return collectedCount("containers") + Math.floor(collectedCount("hearts") / 4) >= 2;
  }

  function known(id: string): boolean {
    if (!id) return true;
    if (!isOcarina) {
      return progress.capabilities[id] === true || progress.checkedCollectibles[id] === true;
    }
    if (id === "bottle" && collectedCount("bottles") > 0) return true;
    if (id === "letter" && progress.checkedCollectibles["bottles-4"] === true) return true;
    if (id === "din" && progress.checkedCollectibles["fairies-1"] === true) return true;
    if (id === "hook" && known("long")) return true;
    if (id === "health5" && hasFiveHearts()) return true;
    if (/^skull\d+$/.test(id)) return collectedCount("skulls") >= Number(id.slice(5));
    if (/^poe\d+$/.test(id)) return collectedCount("poes") >= Number(id.slice(3));
    if (id === "magicBeans" && (hasPlantedBeans() || progress.capabilities.magicBeans === true)) {
      return true;
    }
    const col = collectiblesByKey.get(id);
    if (col) return collectionDone(col);
    return progress.capabilities[id] === true || hasRouteGrant(id);
  }

  function reqOK(requirements?: string): boolean {
    if (!requirements) return true;
    return requirements
      .split("+")
      .every((group) => group.split("/").some((token) => known(token.trim())));
  }

  function ageOK(age?: string, targetForm = form): boolean {
    return !age || age === "e" || age === targetForm;
  }

  function conditionsOK(
    rule: { age?: string; req?: string; childReq?: string; adultReq?: string },
    targetForm = form
  ): boolean {
    return (
      ageOK(rule.age, targetForm) &&
      reqOK(rule.req) &&
      reqOK(targetForm === "c" ? rule.childReq : rule.adultReq)
    );
  }

  function storyProgressIndex(): number {
    if (!isOcarina) return Math.max(0, mainChapters.length - 1);
    const idx = mainChapters.findIndex(
      (c) =>
        !c.defer &&
        !progress.passedChapters.includes(c.key) &&
        !(c.unlockNextOn && known(c.unlockNextOn))
    );
    return idx === -1 ? Math.max(0, mainChapters.length - 1) : idx;
  }

  function chapterReached(chapterKey?: string): boolean {
    if (!isOcarina) return true;
    if (!chapterKey) return true;
    const pos = mainPositions.get(chapterKey);
    if (pos === undefined) return true;
    return pos <= storyProgressIndex();
  }

  function chapterVisible(chapter: ChapterItem): boolean {
    if (!isOcarina) return true;
    if (chapter.kind === "side" && chapter.sideAfterKey) {
      return (
        chapterReached(chapter.sideAfterKey) &&
        (chapter.sideReq ? reqOK(chapter.sideReq) : progress.passedChapters.includes(chapter.sideAfterKey))
      );
    }
    return chapterReached(chapter.key);
  }

  function categoryVisible(categoryKey: string): boolean {
    if (isOcarina) {
      if (categoryKey === "thoughts") {
        return progress.preferences.showFairyThoughts === true;
      }
      return true;
    }
    const vis = progress.preferences.visibleCategories;
    if (Array.isArray(vis)) {
      return vis.includes(categoryKey);
    }
    const cat = categoriesByKey.get(categoryKey);
    return cat ? cat.defaultVisible !== false : true;
  }

  function areaVisible(area: AreaItem): boolean {
    if (!isOcarina) return true;
    const entries = entriesByArea.get(area.key) || [];
    return (
      (chapterReached(area.firstChapterKey) && reqOK(area.revealReq)) ||
      progress.visitedAreas.includes(area.key) ||
      entries.some(collectionDone)
    );
  }

  function areaReachable(area: AreaItem, targetForm = form): boolean {
    if (!isOcarina) return true;
    return (
      (chapterReached(area.firstChapterKey) || progress.visitedAreas.includes(area.key)) &&
      conditionsOK(area, targetForm)
    );
  }

  function collectibleAvailable(entry: CollectibleItem, targetForm = form): boolean {
    if (!isOcarina) return true;
    const area = entry.areaKey ? areasByKey.get(entry.areaKey) : undefined;
    if (!area) return conditionsOK(entry, targetForm);
    return areaReachable(area, targetForm) && conditionsOK(entry, targetForm);
  }

  function hasAlternativeWindow(entry: CollectibleItem): boolean {
    if (!isOcarina || !known("ageTravel")) return false;
    const otherForm = form === "c" ? "a" : "c";
    return collectibleAvailable(entry, otherForm);
  }

  function isAreaVisited(area: AreaItem): boolean {
    if (!isOcarina) return true;
    const entries = entriesByArea.get(area.key) || [];
    return (
      progress.visitedAreas.includes(area.key) ||
      bundle.chapters.some(
        (c) =>
          progress.passedChapters.includes(c.key) &&
          c.areaKeys?.[0] === area.key &&
          bundle.tasks.some((t) => t.chapterKey === c.key && t.taskType === "story")
      ) ||
      entries.some(collectionDone)
    );
  }

  function areaProgress(area: AreaItem): AreaStats {
    const entries = (entriesByArea.get(area.key) || []).filter((e) => categoryVisible(e.categoryKey));
    const ready: CollectibleItem[] = [];
    const done: CollectibleItem[] = [];
    let otherAge = 0;

    for (const entry of entries) {
      if (collectionDone(entry)) {
        done.push(entry);
      } else if (collectibleAvailable(entry)) {
        ready.push(entry);
      } else if (hasAlternativeWindow(entry)) {
        otherAge++;
      }
    }

    return {
      total: entries.length,
      ready,
      done,
      locked: Math.max(0, entries.length - done.length - ready.length),
      otherAge,
    };
  }

  function gearImplied(capKey: string): boolean {
    if (!isOcarina) return false;
    return (
      hasRouteGrant(capKey) ||
      (capKey === "bottle" && collectedCount("bottles") > 0) ||
      (capKey === "din" && progress.checkedCollectibles["fairies-1"] === true) ||
      (capKey === "letter" && progress.checkedCollectibles["bottles-4"] === true) ||
      (capKey === "hook" && known("long")) ||
      (capKey === "magicBeans" && hasPlantedBeans()) ||
      (capKey === "health5" && hasFiveHearts())
    );
  }

  function taskReviewProgress(task: TaskItem): ReviewProgress | null {
    const kinds = task.rulePayload?.reviewKinds;
    if (!Array.isArray(kinds) || kinds.length === 0) return null;
    let done = 0;
    let total = 0;
    for (const cat of bundle.categories) {
      if (!kinds.includes(cat.key)) continue;
      done += collectedCount(cat.key);
      total += cat.maxCount || bundle.collectibles.filter((c) => c.categoryKey === cat.key).length;
    }
    return { done, total };
  }

  function taskCompletedByEvidence(task: TaskItem): boolean {
    const ev = task.rulePayload?.completionEvidence;
    return Boolean(ev && reqOK(ev));
  }

  function taskDone(task: TaskItem): boolean {
    if (!isOcarina) {
      return progress.checkedTasks[task.key] === true;
    }
    const rule = task.rulePayload || {};
    if (rule.collectionKey) {
      const entry = collectiblesByKey.get(rule.collectionKey);
      return entry ? collectionDone(entry) : false;
    }
    if (rule.gearKey) {
      return known(rule.gearKey);
    }
    const review = taskReviewProgress(task);
    if (review) {
      return review.total > 0 && review.done === review.total;
    }
    return progress.checkedTasks[task.key] === true || taskCompletedByEvidence(task);
  }

  function taskVisible(task: TaskItem): boolean {
    if (!isOcarina) return true;
    if (task.taskType === "story" || taskDone(task)) return true;
    const rule = task.rulePayload || {};
    if (rule.collectionKey) {
      const entry = collectiblesByKey.get(rule.collectionKey);
      return entry ? collectibleAvailable(entry) : true;
    }
    return conditionsOK(rule);
  }

  function isCategorySyncedForTask(task: TaskItem): boolean {
    if (!isOcarina) return false;
    const rule = task.rulePayload || {};
    const entry = rule.collectionKey ? collectiblesByKey.get(rule.collectionKey) : undefined;
    const ability = rule.gearKey || entry?.abilityKey;
    return taskCompletedByEvidence(task) || Boolean(ability && gearImplied(ability));
  }

  function getCategoryTotal(cat: CategoryItem): number {
    return cat.maxCount || bundle.collectibles.filter((c) => c.categoryKey === cat.key).length;
  }

  return {
    isOcarina,
    form,
    mainChapters,
    storyProgressIndex,
    chapterReached,
    chapterVisible,
    categoryVisible,
    areaVisible,
    areaReachable,
    isAreaVisited,
    collectibleAvailable,
    collectionDone,
    collectedCount,
    areaProgress,
    known,
    reqOK,
    gearImplied,
    taskReviewProgress,
    taskCompletedByEvidence,
    taskDone,
    taskVisible,
    isCategorySyncedForTask,
    getCategoryTotal,
  };
}

/**
 * 根据任务勾选操作返回变更后的不可变进度快照（兼容时之笛联动规则）
 */
export function applyTaskToggle(
  bundle: GameBundle,
  prev: GameProgressState,
  task: TaskItem,
  checked: boolean
): GameProgressState {
  const next: GameProgressState = {
    ...prev,
    checkedTasks: { ...prev.checkedTasks },
    checkedCollectibles: { ...prev.checkedCollectibles },
    capabilities: { ...prev.capabilities },
    visitedAreas: [...prev.visitedAreas],
    stateAxes: { ...prev.stateAxes },
  };

  if (bundle.game.ruleMeta?.engine !== "zelda-oot") {
    if (checked) next.checkedTasks[task.key] = true;
    else delete next.checkedTasks[task.key];
    return next;
  }

  const rule = task.rulePayload || {};
  if (rule.collectionKey) {
    const col = bundle.collectibles.find((c) => c.key === rule.collectionKey);
    if (col?.abilityKey) {
      if (checked) next.capabilities[col.abilityKey] = true;
      else delete next.capabilities[col.abilityKey];
    } else if (col) {
      if (checked) next.checkedCollectibles[col.key] = true;
      else delete next.checkedCollectibles[col.key];
      if (checked && col.areaKey && !next.visitedAreas.includes(col.areaKey)) {
        next.visitedAreas.push(col.areaKey);
      }
    }
  } else if (rule.gearKey) {
    if (checked) next.capabilities[rule.gearKey] = true;
    else delete next.capabilities[rule.gearKey];
  } else {
    if (checked) next.checkedTasks[task.key] = true;
    else delete next.checkedTasks[task.key];
  }

  if (task.key === "time-5") next.stateAxes.form = checked ? "a" : "c";
  if (checked && task.key === "well-0") {
    next.stateAxes.form = "c";
    next.capabilities.ageTravel = true;
  }
  if (checked && task.key === "spirit-4") next.stateAxes.form = "c";
  if (checked && ["fire-0", "shadow-0", "spirit-5", "spirit-1"].includes(task.key)) {
    next.stateAxes.form = "a";
  }

  return next;
}

export function applyCollectibleToggle(
  bundle: GameBundle,
  prev: GameProgressState,
  entry: CollectibleItem,
  checked: boolean
): GameProgressState {
  const next: GameProgressState = {
    ...prev,
    checkedCollectibles: { ...prev.checkedCollectibles },
    capabilities: { ...prev.capabilities },
    visitedAreas: [...prev.visitedAreas],
  };

  if (bundle.game.ruleMeta?.engine === "zelda-oot" && entry.abilityKey) {
    if (checked) next.capabilities[entry.abilityKey] = true;
    else delete next.capabilities[entry.abilityKey];
  } else {
    if (checked) next.checkedCollectibles[entry.key] = true;
    else delete next.checkedCollectibles[entry.key];
  }

  if (checked && entry.areaKey && !next.visitedAreas.includes(entry.areaKey)) {
    next.visitedAreas.push(entry.areaKey);
  }
  return next;
}
