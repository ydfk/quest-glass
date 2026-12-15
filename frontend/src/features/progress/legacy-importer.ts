import type { GameBundle } from "@/types/game";
import { createDefaultProgress, normalizeProgressState, type GameNotesMap, type GameProgressState } from "./types";

export interface ImportedProgressPackage {
  format: "questglass" | "legacy-ocarina" | "legacy-gta6";
  progress: GameProgressState;
  notes: GameNotesMap;
}

const LEGACY_OOT_STAGE_ORDER = [
  "forest",
  "castle",
  "ranch",
  "woods",
  "village",
  "mountain",
  "returntown",
  "zora",
  "time",
  "foresttemple",
  "fire",
  "ice",
  "water",
  "well",
  "shadow",
  "desert",
  "spirit",
  "cleanup",
  "final",
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * 解析并无损迁移进度 JSON：
 * 1. QuestGlass 标准备份格式 `{ format: "questglass", gameSlug, progress, notes }`
 * 2. 旧版《塞尔达：时之笛》ocarina_progress.json（v1~v5）
 * 3. 旧版《GTA 6》gta6_progress.json（v1）
 */
export function parseImportedProgress(raw: unknown, bundle: GameBundle): ImportedProgressPackage {
  if (!isRecord(raw)) {
    throw new Error("无法识别的 JSON 格式");
  }

  // 1. QuestGlass 原生备份格式
  if (raw.format === "questglass" && isRecord(raw.progress)) {
    const notes: GameNotesMap = {};
    if (isRecord(raw.notes)) {
      for (const [k, v] of Object.entries(raw.notes)) {
        if (typeof v === "string") notes[k] = v.slice(0, 10000);
      }
    }
    return {
      format: "questglass",
      progress: normalizeProgressState(raw.progress, bundle),
      notes,
    };
  }

  // 2. 旧版 GTA 6 格式（含 chapter, checked, notes, counts）
  if (
    raw.version === 1 &&
    typeof raw.chapter === "string" &&
    isRecord(raw.checked) &&
    isRecord(raw.counts)
  ) {
    return parseLegacyGTA6(raw, bundle);
  }

  // 3. 旧版《塞尔达：时之笛》格式（含 passed 数组与 checked 对象）
  if (isRecord(raw.checked) && Array.isArray(raw.passed)) {
    return parseLegacyOcarina(raw, bundle);
  }

  throw new Error("无法识别为当前游戏的进度备份或旧版手册进度文件");
}

function parseLegacyGTA6(raw: Record<string, unknown>, bundle: GameBundle): ImportedProgressPackage {
  const next = createDefaultProgress(bundle);
  const chapterKeys = new Set(bundle.chapters.map((c) => c.key));
  const taskKeys = new Set(bundle.tasks.map((t) => t.key));
  const colKeys = new Set(bundle.collectibles.map((c) => c.key));
  const trophyKeys = new Set(bundle.trophies.map((t) => t.key));
  const eggProgressKeys = new Set(bundle.eggs.map((e) => e.progressKey || e.key));

  if (typeof raw.chapter === "string" && chapterKeys.has(raw.chapter)) {
    next.currentChapter = raw.chapter;
  }

  const checked = raw.checked as Record<string, unknown>;
  for (const [key, val] of Object.entries(checked)) {
    if (val !== true) continue;
    if (taskKeys.has(key)) next.checkedTasks[key] = true;
    if (colKeys.has(key)) next.checkedCollectibles[key] = true;
    if (trophyKeys.has(key)) next.checkedTrophies[key] = true;
    if (eggProgressKeys.has(key)) next.checkedEggs[key] = true;
  }

  const notes: GameNotesMap = {};
  if (isRecord(raw.notes)) {
    for (const [k, v] of Object.entries(raw.notes)) {
      if (chapterKeys.has(k) && typeof v === "string") {
        notes[k] = v.slice(0, 4000);
      }
    }
  }

  const counts = raw.counts as Record<string, unknown>;
  const goalMax = new Map<string, number>();
  for (const cat of bundle.categories) {
    if (cat.mode === "manual_counter" && cat.key.startsWith("goal:")) {
      goalMax.set(cat.key.slice(5), cat.maxCount || 9999);
    }
  }
  for (const [k, val] of Object.entries(counts)) {
    const n = Math.trunc(Number(val));
    const max = goalMax.get(k);
    if (max !== undefined && Number.isSafeInteger(n) && n >= 0) {
      next.manualCounts[k] = Math.min(n, max);
    }
  }

  if (Array.isArray(raw.visibleCategories)) {
    const validCats = new Set(bundle.categories.filter((c) => c.mode !== "manual_counter").map((c) => c.key));
    next.preferences.visibleCategories = raw.visibleCategories.filter(
      (k): k is string => typeof k === "string" && validCats.has(k)
    );
  }

  return { format: "legacy-gta6", progress: next, notes };
}

function parseLegacyOcarina(raw: Record<string, unknown>, bundle: GameBundle): ImportedProgressPackage {
  const version = Number(raw.version || 5);
  if (version > 5) {
    throw new Error("进度文件来自更新的手册版本");
  }

  const next = createDefaultProgress(bundle);
  next.checkedTasks = {};
  next.checkedCollectibles = {};
  next.capabilities = {};

  const chapterKeys = new Set(bundle.chapters.map((c) => c.key));
  const areaKeys = new Set(bundle.areas.map((a) => a.key));
  const taskKeys = new Set(bundle.tasks.map((t) => t.key));
  const colKeys = new Set(bundle.collectibles.map((c) => c.key));
  const capKeys = new Set(bundle.capabilities.map((c) => c.key));

  const rawChecked = raw.checked as Record<string, unknown>;
  for (const [k, v] of Object.entries(rawChecked)) {
    if (v === true && taskKeys.has(k)) {
      next.checkedTasks[k] = true;
    }
  }

  const notes: GameNotesMap = {};
  if (isRecord(raw.notes)) {
    for (const [k, v] of Object.entries(raw.notes)) {
      if (chapterKeys.has(k) && typeof v === "string") {
        notes[k] = v.slice(0, 10000);
      }
    }
  }

  next.passedChapters = [
    ...new Set((raw.passed as unknown[]).filter((id): id is string => typeof id === "string" && chapterKeys.has(id))),
  ];

  const orderList = bundle.game.ruleMeta?.legacyStageOrder || LEGACY_OOT_STAGE_ORDER;
  if (typeof raw.currentStage === "string" && chapterKeys.has(raw.currentStage)) {
    next.currentChapter = raw.currentStage;
  } else if (typeof raw.current === "number" && Number.isInteger(raw.current) && orderList[raw.current]) {
    next.currentChapter = orderList[raw.current];
  } else {
    next.currentChapter = "castle";
  }

  if (!raw.currentStage) {
    if (next.checkedTasks["mountain-0"] || next.passedChapters.includes("mountain")) {
      next.checkedTasks["village-6"] = true;
    }
    if (next.checkedTasks["mountain-1"] || next.passedChapters.includes("mountain")) {
      next.checkedTasks["village-7"] = true;
    }
  }

  next.preferences.region = typeof raw.region === "string" && areaKeys.has(raw.region) ? raw.region : "";
  if (Array.isArray(raw.visited)) {
    next.visitedAreas = [
      ...new Set(raw.visited.filter((id): id is string => typeof id === "string" && areaKeys.has(id))),
    ];
  }

  next.stateAxes.form = raw.form === "a" ? "a" : "c";
  next.preferences.showCollectionMarkers = raw.showCollectionMarkers !== false;
  next.preferences.showFairyThoughts = raw.showFairyThoughts === true;

  if (isRecord(raw.collected)) {
    for (const [k, v] of Object.entries(raw.collected)) {
      if (v === true && colKeys.has(k)) {
        next.checkedCollectibles[k] = true;
      }
    }
  }

  if (isRecord(raw.gear)) {
    for (const [k, v] of Object.entries(raw.gear)) {
      if (v === true && capKeys.has(k)) {
        next.capabilities[k] = true;
      }
    }
  }

  if (isRecord(raw.revealed)) {
    for (const [k, v] of Object.entries(raw.revealed)) {
      if (v === true && capKeys.has(k)) {
        next.revealedCapabilities[k] = true;
      }
    }
  }

  if (next.checkedTasks["zora-6"] && typeof (raw.gear as Record<string, unknown> | undefined)?.scareRecorded !== "boolean") {
    next.capabilities.scareRecorded = true;
  }
  delete next.checkedTasks["zora-6"];

  if (version < 4) {
    // 兼容 v3 及更早版本的任务-收集映射回填
    for (const task of bundle.tasks) {
      const rule = task.rulePayload || {};
      if (rule.collectionKey && next.checkedTasks[task.key] && !raw.collected && !["woods-4", "desert-2"].includes(task.key)) {
        const entry = bundle.collectibles.find((c) => c.key === rule.collectionKey);
        if (entry?.abilityKey) next.capabilities[entry.abilityKey] = true;
        else if (entry) next.checkedCollectibles[entry.key] = true;
        delete next.checkedTasks[task.key];
      }
      if (rule.gearKey && next.checkedTasks[task.key]) {
        if (task.key === "returntown-6") next.capabilities.wallet = true;
        else if (!(rule.gearKey in next.capabilities)) next.capabilities[rule.gearKey] = true;
        delete next.checkedTasks[task.key];
      }
    }
    if (next.passedChapters.includes("time") || next.stateAxes.form === "a") {
      next.checkedTasks["time-5"] = true;
      if (!next.passedChapters.includes("foresttemple")) next.stateAxes.form = "a";
    }
    if (next.passedChapters.includes("village") && !("gate" in next.capabilities)) {
      next.capabilities.gate = true;
    }
    if (next.passedChapters.includes("well") || next.capabilities.wellOpen) {
      next.capabilities.ageTravel = true;
    }
    if (isRecord(raw.gear) && raw.gear.finalPrep === true) {
      next.capabilities.gold = true;
    }
  }

  return { format: "legacy-ocarina", progress: next, notes };
}

export function buildExportPackage(
  slug: string,
  progress: GameProgressState,
  notes: GameNotesMap
) {
  return {
    format: "questglass",
    version: 1,
    gameSlug: slug,
    exportedAt: new Date().toISOString(),
    progress,
    notes,
  };
}
