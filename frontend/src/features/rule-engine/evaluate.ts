import type {
  AreaItem,
  CategoryItem,
  ChapterItem,
  CollectibleItem,
  GameBundle,
  TaskItem,
} from "@/types/game";
import type { GameProgressState } from "@/features/progress/types";

export interface SyncChangeSummary {
  unlockedTrophyTitles: string[];
  syncedEggTitles: string[];
  syncedCollectibleTitles: string[];
  syncedTaskTitles: string[];
  updatedGoals: string[];
}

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

export function createRuleEvaluator(bundle: GameBundle, rawProgress: GameProgressState) {
  const progress: GameProgressState = {
    currentChapter: rawProgress?.currentChapter || "",
    passedChapters: Array.isArray(rawProgress?.passedChapters) ? rawProgress.passedChapters : [],
    checkedTasks: rawProgress?.checkedTasks || {},
    checkedCollectibles: rawProgress?.checkedCollectibles || {},
    checkedTrophies: rawProgress?.checkedTrophies || {},
    checkedEggs: rawProgress?.checkedEggs || {},
    capabilities: rawProgress?.capabilities || {},
    revealedCapabilities: rawProgress?.revealedCapabilities || {},
    visitedAreas: Array.isArray(rawProgress?.visitedAreas) ? rawProgress.visitedAreas : [],
    manualCounts: rawProgress?.manualCounts || {},
    stateAxes: rawProgress?.stateAxes || {},
    preferences: rawProgress?.preferences || {},
  };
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

export interface ToggleSyncResult {
  nextState: GameProgressState;
  summary: SyncChangeSummary;
}

function resolveEggProgressKey(bundle: GameBundle, eggKey: string): string | undefined {
  const egg = bundle.eggs?.find((e) => e.key === eggKey || e.progressKey === eggKey);
  return egg ? egg.progressKey || egg.key : undefined;
}

function getOtherAutoGrantedTrophies(bundle: GameBundle, checkedTasks: Record<string, boolean>, excludeTaskKey?: string): Set<string> {
  const granted = new Set<string>();
  for (const t of bundle.tasks || []) {
    if (t.key === excludeTaskKey || checkedTasks[t.key] !== true) continue;
    for (const tk of t.rulePayload?.autoGrantTrophyKeys || []) {
      granted.add(tk);
    }
  }
  return granted;
}

function getOtherLinkedEggProgressKeys(bundle: GameBundle, checkedTasks: Record<string, boolean>, excludeTaskKey?: string): Set<string> {
  const linked = new Set<string>();
  for (const t of bundle.tasks || []) {
    if (t.key === excludeTaskKey || checkedTasks[t.key] !== true) continue;
    for (const ek of t.rulePayload?.linkedEggKeys || []) {
      const pk = resolveEggProgressKey(bundle, ek);
      if (pk) linked.add(pk);
    }
  }
  return linked;
}

function getOtherLinkedCollectibleKeys(bundle: GameBundle, checkedTasks: Record<string, boolean>, excludeTaskKey?: string): Set<string> {
  const linked = new Set<string>();
  for (const t of bundle.tasks || []) {
    if (t.key === excludeTaskKey || checkedTasks[t.key] !== true) continue;
    for (const ck of t.rulePayload?.linkedCollectibleKeys || []) {
      linked.add(ck);
    }
  }
  return linked;
}

function applyCategoryGoalDelta(
  bundle: GameBundle,
  prev: GameProgressState,
  nextCols: Record<string, boolean>,
  nextManualCounts: Record<string, number>
): Record<string, number> {
  const links = bundle.game.ruleMeta?.categoryGoalLinks;
  if (!links) return nextManualCounts;

  const updated = { ...nextManualCounts };
  const categoriesByKey = new Map((bundle.categories || []).map((c) => [c.key, c]));

  for (const [colCatKey, link] of Object.entries(links)) {
    const items = (bundle.collectibles || []).filter((c) => c.categoryKey === colCatKey);
    const prevCount = items.filter((c) => prev?.checkedCollectibles?.[c.key] === true).length;
    const nextCount = items.filter((c) => nextCols[c.key] === true).length;
    const delta = nextCount - prevCount;
    const manualKey = link.categoryKey.startsWith("goal:")
      ? link.categoryKey.slice(5)
      : link.categoryKey;
    const goalCat = categoriesByKey.get(link.categoryKey);
    const maxCount = goalCat?.maxCount && goalCat.maxCount > 0 ? goalCat.maxCount : Number.MAX_SAFE_INTEGER;
    const currentGoal = typeof updated[manualKey] === "number" ? updated[manualKey] : 0;

    if (delta !== 0) {
      const shifted = Math.max(nextCount, currentGoal + delta);
      updated[manualKey] = Math.min(maxCount, shifted);
    } else if (nextCount > currentGoal) {
      updated[manualKey] = Math.min(maxCount, nextCount);
    }
  }
  return updated;
}

/**
 * 统一重算派生进度：组合奖杯规则、陌生人奖杯达成、分类计数与白金奖杯联动
 */
export function reconcileDerivedProgress(
  bundle: GameBundle,
  prev: GameProgressState,
  state: GameProgressState,
  options?: {
    changedTaskKey?: string;
    changedEggProgressKey?: string;
    changedCollectibleKey?: string;
    changedTrophyKey?: string;
  }
): GameProgressState {
  const ruleMeta = bundle.game.ruleMeta;
  if (!ruleMeta) return state;

  const nextTrophies = { ...state.checkedTrophies };
  const nextManualCounts = applyCategoryGoalDelta(bundle, prev, state.checkedCollectibles, state.manualCounts || {});

  // 1. 组合触发奖杯规则（如：保龄球馆任务 + 3 件物品 => 去打保龄吧；飞碟彩蛋 => 真相就在那里）
  for (const rule of ruleMeta.bundleTrophyRules || []) {
    const tasksOk = (rule.taskKeys || []).every((tk) => state.checkedTasks[tk] === true);
    const colsOk = (rule.collectibleKeys || []).every((ck) => state.checkedCollectibles[ck] === true);
    const eggsOk = (rule.eggKeys || []).every((ek) => {
      const pk = resolveEggProgressKey(bundle, ek) || ek;
      return state.checkedEggs[pk] === true;
    });
    const hasConditions =
      (rule.taskKeys?.length || 0) + (rule.collectibleKeys?.length || 0) + (rule.eggKeys?.length || 0) > 0;

    if (hasConditions && tasksOk && colsOk && eggsOk) {
      nextTrophies[rule.trophyKey] = true;
    } else {
      const touchesThisRule =
        (options?.changedTaskKey && rule.taskKeys?.includes(options.changedTaskKey)) ||
        (options?.changedCollectibleKey && rule.collectibleKeys?.includes(options.changedCollectibleKey)) ||
        (options?.changedEggProgressKey &&
          rule.eggKeys?.some((ek) => (resolveEggProgressKey(bundle, ek) || ek) === options.changedEggProgressKey));
      if (touchesThisRule) {
        delete nextTrophies[rule.trophyKey];
      }
    }
  }

  // 2. 「陌生人和怪胎」达标（完成 8 条计杯陌生人任务线自动点亮）
  if (ruleMeta.strangerTrophy?.trophyKey) {
    const { trophyKey, requiredCount } = ruleMeta.strangerTrophy;
    const completedStrangers = (bundle.tasks || []).filter(
      (t) => t.rulePayload?.strangerGroup === trophyKey && state.checkedTasks[t.key] === true
    ).length;

    if (completedStrangers >= requiredCount) {
      nextTrophies[trophyKey] = true;
    } else if (options?.changedTaskKey) {
      const changedTask = (bundle.tasks || []).find((t) => t.key === options.changedTaskKey);
      if (changedTask?.rulePayload?.strangerGroup === trophyKey) {
        delete nextTrophies[trophyKey];
      }
    }
  }

  // 3. 白金奖杯自动判断：当其余全部奖杯解锁时自动点亮白金杯；保留用户直接手动勾选白金杯的兼容
  if (ruleMeta.platinumTrophyKey && (bundle.trophies || []).length > 1) {
    const platKey = ruleMeta.platinumTrophyKey;
    const others = (bundle.trophies || []).filter((t) => t.key !== platKey);
    const allOthersDone = others.length > 0 && others.every((t) => nextTrophies[t.key] === true);
    if (allOthersDone) {
      nextTrophies[platKey] = true;
    } else if (nextTrophies[platKey] === true && options?.changedTrophyKey !== platKey) {
      const anyOtherTurnedOff = others.some(
        (t) => prev.checkedTrophies?.[t.key] === true && nextTrophies[t.key] !== true
      );
      if (anyOtherTurnedOff) {
        delete nextTrophies[platKey];
      }
    }
  }

  return {
    ...state,
    checkedTrophies: nextTrophies,
    manualCounts: nextManualCounts,
  };
}

export function summarizeProgressDiff(
  bundle: GameBundle,
  prev: GameProgressState,
  next: GameProgressState,
  exclude?: { taskKey?: string; collectibleKey?: string; eggKey?: string; trophyKey?: string }
): SyncChangeSummary {
  const trophiesByKey = new Map((bundle.trophies || []).map((t) => [t.key, t.title]));
  const eggsByPk = new Map((bundle.eggs || []).map((e) => [e.progressKey || e.key, e.title]));
  const colsByKey = new Map((bundle.collectibles || []).map((c) => [c.key, c.title || c.key]));
  const tasksByKey = new Map((bundle.tasks || []).map((t) => [t.key, t.title]));
  const catsByKey = new Map((bundle.categories || []).map((c) => [c.key, c.title]));

  const unlockedTrophyTitles: string[] = [];
  for (const [k, v] of Object.entries(next.checkedTrophies || {})) {
    if (v && prev.checkedTrophies?.[k] !== true && k !== exclude?.trophyKey) {
      unlockedTrophyTitles.push(trophiesByKey.get(k) || k);
    }
  }

  const syncedEggTitles: string[] = [];
  for (const [k, v] of Object.entries(next.checkedEggs || {})) {
    if (v && prev.checkedEggs?.[k] !== true && k !== exclude?.eggKey) {
      syncedEggTitles.push(eggsByPk.get(k) || k);
    }
  }

  const syncedCollectibleTitles: string[] = [];
  for (const [k, v] of Object.entries(next.checkedCollectibles || {})) {
    if (v && prev.checkedCollectibles?.[k] !== true && k !== exclude?.collectibleKey) {
      syncedCollectibleTitles.push(colsByKey.get(k) || k);
    }
  }

  const syncedTaskTitles: string[] = [];
  for (const [k, v] of Object.entries(next.checkedTasks || {})) {
    if (v && prev.checkedTasks?.[k] !== true && k !== exclude?.taskKey) {
      syncedTaskTitles.push(tasksByKey.get(k) || k);
    }
  }

  const updatedGoals: string[] = [];
  for (const [k, v] of Object.entries(next.manualCounts || {})) {
    if (v !== (prev.manualCounts?.[k] ?? 0)) {
      const catTitle = catsByKey.get(k) || catsByKey.get(`goal:${k}`);
      updatedGoals.push(`${catTitle || k} (${v})`);
    }
  }

  return {
    unlockedTrophyTitles,
    syncedEggTitles,
    syncedCollectibleTitles,
    syncedTaskTitles,
    updatedGoals,
  };
}

/**
 * 任务勾选与跨模块自动联动（返回新状态与联动摘要）
 */
export function applyTaskToggleWithSync(
  bundle: GameBundle,
  prev: GameProgressState,
  task: TaskItem,
  checked: boolean
): ToggleSyncResult {
  const next: GameProgressState = {
    ...prev,
    checkedTasks: { ...prev?.checkedTasks },
    checkedCollectibles: { ...prev?.checkedCollectibles },
    checkedTrophies: { ...prev?.checkedTrophies },
    checkedEggs: { ...prev?.checkedEggs },
    manualCounts: { ...prev?.manualCounts },
    capabilities: { ...prev?.capabilities },
    visitedAreas: [...(prev?.visitedAreas ?? [])],
    stateAxes: { ...prev?.stateAxes },
  };

  if (bundle.game.ruleMeta?.engine !== "zelda-oot") {
    if (checked) next.checkedTasks[task.key] = true;
    else delete next.checkedTasks[task.key];

    const rule = task.rulePayload || {};
    const otherTrophies = checked ? new Set<string>() : getOtherAutoGrantedTrophies(bundle, next.checkedTasks, task.key);
    for (const tk of rule.autoGrantTrophyKeys || []) {
      if (checked) next.checkedTrophies[tk] = true;
      else if (!otherTrophies.has(tk)) delete next.checkedTrophies[tk];
    }

    const otherEggPks = checked ? new Set<string>() : getOtherLinkedEggProgressKeys(bundle, next.checkedTasks, task.key);
    for (const ek of rule.linkedEggKeys || []) {
      const pk = resolveEggProgressKey(bundle, ek) || ek;
      const hasCol = (bundle.collectibles || []).some((c) => c.key === pk);
      if (checked) {
        next.checkedEggs[pk] = true;
        if (hasCol) next.checkedCollectibles[pk] = true;
      } else if (!otherEggPks.has(pk)) {
        delete next.checkedEggs[pk];
        if (hasCol) delete next.checkedCollectibles[pk];
      }
    }

    const otherColKeys = checked ? new Set<string>() : getOtherLinkedCollectibleKeys(bundle, next.checkedTasks, task.key);
    for (const ck of rule.linkedCollectibleKeys || []) {
      const matchingEgg = (bundle.eggs || []).find((e) => (e.progressKey || e.key) === ck);
      if (checked) {
        next.checkedCollectibles[ck] = true;
        if (matchingEgg) next.checkedEggs[ck] = true;
      } else if (!otherColKeys.has(ck)) {
        delete next.checkedCollectibles[ck];
        if (matchingEgg) delete next.checkedEggs[ck];
      }
    }

    const reconciled = reconcileDerivedProgress(bundle, prev, next, { changedTaskKey: task.key });
    return {
      nextState: reconciled,
      summary: summarizeProgressDiff(bundle, prev, reconciled, { taskKey: task.key }),
    };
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

  return {
    nextState: next,
    summary: summarizeProgressDiff(bundle, prev, next, { taskKey: task.key }),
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
  return applyTaskToggleWithSync(bundle, prev, task, checked).nextState;
}

export function applyCollectibleToggleWithSync(
  bundle: GameBundle,
  prev: GameProgressState,
  entry: CollectibleItem,
  checked: boolean
): ToggleSyncResult {
  const next: GameProgressState = {
    ...prev,
    checkedCollectibles: { ...prev?.checkedCollectibles },
    checkedEggs: { ...prev?.checkedEggs },
    checkedTrophies: { ...prev?.checkedTrophies },
    manualCounts: { ...prev?.manualCounts },
    capabilities: { ...prev?.capabilities },
    visitedAreas: [...(prev?.visitedAreas ?? [])],
  };

  if (bundle.game.ruleMeta?.engine === "zelda-oot" && entry.abilityKey) {
    if (checked) next.capabilities[entry.abilityKey] = true;
    else delete next.capabilities[entry.abilityKey];
  } else {
    if (checked) next.checkedCollectibles[entry.key] = true;
    else delete next.checkedCollectibles[entry.key];

    const matchingEgg = (bundle.eggs || []).find((e) => (e.progressKey || e.key) === entry.key);
    if (matchingEgg) {
      const pk = matchingEgg.progressKey || matchingEgg.key;
      if (checked) next.checkedEggs[pk] = true;
      else delete next.checkedEggs[pk];
    }
  }

  if (checked && entry.areaKey && !next.visitedAreas.includes(entry.areaKey)) {
    next.visitedAreas.push(entry.areaKey);
  }

  const reconciled = reconcileDerivedProgress(bundle, prev, next, { changedCollectibleKey: entry.key });
  return {
    nextState: reconciled,
    summary: summarizeProgressDiff(bundle, prev, reconciled, { collectibleKey: entry.key }),
  };
}

export function applyCollectibleToggle(
  bundle: GameBundle,
  prev: GameProgressState,
  entry: CollectibleItem,
  checked: boolean
): GameProgressState {
  return applyCollectibleToggleWithSync(bundle, prev, entry, checked).nextState;
}

/**
 * 彩蛋勾选与跨模块双向联动（同步同名收集物、陌生人任务与对应奖杯）
 */
export function applyEggToggleWithSync(
  bundle: GameBundle,
  prev: GameProgressState,
  progressKey: string,
  checked: boolean
): ToggleSyncResult {
  const next: GameProgressState = {
    ...prev,
    checkedEggs: { ...prev?.checkedEggs },
    checkedCollectibles: { ...prev?.checkedCollectibles },
    checkedTasks: { ...prev?.checkedTasks },
    checkedTrophies: { ...prev?.checkedTrophies },
    manualCounts: { ...prev?.manualCounts },
  };

  const egg = (bundle.eggs || []).find((e) => e.progressKey === progressKey || e.key === progressKey);
  const hasCol = (bundle.collectibles || []).some((c) => c.key === progressKey);

  if (checked) {
    next.checkedEggs[progressKey] = true;
    if (hasCol) next.checkedCollectibles[progressKey] = true;
  } else {
    delete next.checkedEggs[progressKey];
    if (hasCol) delete next.checkedCollectibles[progressKey];
  }

  // 若该彩蛋唯一对应某条陌生人任务线（如 柯克与臭猿 / 失踪游客），自动双向同步任务勾选状态
  if (egg) {
    for (const task of bundle.tasks || []) {
      if (task.taskType === "stranger" && task.rulePayload?.linkedEggKeys?.includes(egg.key)) {
        if (checked) next.checkedTasks[task.key] = true;
        else delete next.checkedTasks[task.key];
      }
    }
  }

  const reconciled = reconcileDerivedProgress(bundle, prev, next, { changedEggProgressKey: progressKey });
  return {
    nextState: reconciled,
    summary: summarizeProgressDiff(bundle, prev, reconciled, { eggKey: progressKey }),
  };
}

/**
 * 奖杯手动勾选反向同步：若奖杯由特定单任务、角色线或组合规则解锁，则一并同步关联节点
 */
export function applyTrophyToggleWithSync(
  bundle: GameBundle,
  prev: GameProgressState,
  trophyKey: string,
  checked: boolean
): ToggleSyncResult {
  const next: GameProgressState = {
    ...prev,
    checkedTrophies: { ...prev?.checkedTrophies },
    checkedTasks: { ...prev?.checkedTasks },
    checkedCollectibles: { ...prev?.checkedCollectibles },
    checkedEggs: { ...prev?.checkedEggs },
    manualCounts: { ...prev.manualCounts },
  };

  if (checked) next.checkedTrophies[trophyKey] = true;
  else delete next.checkedTrophies[trophyKey];

  // 反向同步唯一必得任务（如剧情杯、6 条独立角色杯）
  const matchingTasks = (bundle.tasks || []).filter((t) =>
    t.rulePayload?.autoGrantTrophyKeys?.includes(trophyKey)
  );
  if (matchingTasks.length === 1) {
    const t = matchingTasks[0];
    if (checked) next.checkedTasks[t.key] = true;
    else delete next.checkedTasks[t.key];
  }

  // 反向同步组合规则（如去打保龄吧、真相就在那里）
  for (const rule of bundle.game.ruleMeta?.bundleTrophyRules || []) {
    if (rule.trophyKey !== trophyKey) continue;
    for (const tk of rule.taskKeys || []) {
      if (checked) next.checkedTasks[tk] = true;
      else delete next.checkedTasks[tk];
    }
    for (const ck of rule.collectibleKeys || []) {
      if (checked) next.checkedCollectibles[ck] = true;
      else delete next.checkedCollectibles[ck];
    }
    for (const ek of rule.eggKeys || []) {
      const pk = resolveEggProgressKey(bundle, ek) || ek;
      if (checked) next.checkedEggs[pk] = true;
      else delete next.checkedEggs[pk];
    }
  }

  const reconciled = reconcileDerivedProgress(bundle, prev, next, { changedTrophyKey: trophyKey });
  return {
    nextState: reconciled,
    summary: summarizeProgressDiff(bundle, prev, reconciled, { trophyKey }),
  };
}
