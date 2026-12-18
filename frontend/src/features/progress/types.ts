import type { GameBundle } from "@/types/game";

export interface GameProgressPreferences {
  region?: string;
  showCollectionMarkers?: boolean;
  showFairyThoughts?: boolean;
  visibleCategories?: string[];
  showHiddenTrophies?: boolean;
  spoilerFree?: boolean;
  [key: string]: unknown;
}

export interface GameProgressState {
  currentChapter: string;
  passedChapters: string[];
  checkedTasks: Record<string, boolean>;
  checkedCollectibles: Record<string, boolean>;
  checkedTrophies: Record<string, boolean>;
  checkedEggs: Record<string, boolean>;
  capabilities: Record<string, boolean>;
  revealedCapabilities: Record<string, boolean>;
  visitedAreas: string[];
  manualCounts: Record<string, number>;
  stateAxes: Record<string, string>;
  preferences: GameProgressPreferences;
}

export type GameNotesMap = Record<string, string>;

export function createEmptyProgress(): GameProgressState {
  return {
    currentChapter: "",
    passedChapters: [],
    checkedTasks: {},
    checkedCollectibles: {},
    checkedTrophies: {},
    checkedEggs: {},
    capabilities: {},
    revealedCapabilities: {},
    visitedAreas: [],
    manualCounts: {},
    stateAxes: {},
    preferences: {
      visibleCategories: [],
      showCollectionMarkers: true,
      showFairyThoughts: false,
      showHiddenTrophies: false,
      spoilerFree: true,
    },
  };
}

export function createDefaultProgress(bundle: GameBundle): GameProgressState {
  const def = (bundle.game.ruleMeta?.defaultProgress || {}) as Partial<GameProgressState>;
  const firstChapter = bundle.chapters[0]?.key || "";
  const defaultAxes: Record<string, string> = {};
  for (const axis of bundle.game.stateAxes || []) {
    defaultAxes[axis.key] = axis.defaultValue || axis.options?.[0]?.value || "";
  }

  const defaultCategories = bundle.categories
    .filter((c) => c.mode !== "manual_counter" && c.defaultVisible !== false)
    .map((c) => c.key);

  return {
    currentChapter: typeof def.currentChapter === "string" ? def.currentChapter : firstChapter,
    passedChapters: Array.isArray(def.passedChapters) ? [...def.passedChapters] : [],
    checkedTasks: { ...def.checkedTasks },
    checkedCollectibles: { ...def.checkedCollectibles },
    checkedTrophies: { ...def.checkedTrophies },
    checkedEggs: { ...def.checkedEggs },
    capabilities: { ...def.capabilities },
    revealedCapabilities: { ...def.revealedCapabilities },
    visitedAreas: Array.isArray(def.visitedAreas) ? [...def.visitedAreas] : [],
    manualCounts: { ...def.manualCounts },
    stateAxes: { ...defaultAxes, ...def.stateAxes },
    preferences: {
      visibleCategories: defaultCategories,
      showCollectionMarkers: true,
      showFairyThoughts: false,
      showHiddenTrophies: false,
      spoilerFree: true,
      ...def.preferences,
    },
  };
}

export function normalizeProgressState(
  raw: Record<string, unknown> | null | undefined,
  bundle: GameBundle
): GameProgressState {
  const base = createDefaultProgress(bundle);
  if (!raw || typeof raw !== "object") {
    return base;
  }

  const chapterKeys = new Set(bundle.chapters.map((c) => c.key));
  const areaKeys = new Set(bundle.areas.map((a) => a.key));

  const asBoolMap = (v: unknown, fallback: Record<string, boolean>): Record<string, boolean> => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return fallback;
    const out: Record<string, boolean> = {};
    for (const [k, val] of Object.entries(v)) {
      if (val === true) out[k] = true;
    }
    return out;
  };

  const asNumMap = (v: unknown): Record<string, number> => {
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    const out: Record<string, number> = {};
    for (const [k, val] of Object.entries(v)) {
      const n = Math.trunc(Number(val));
      if (Number.isFinite(n) && n >= 0) out[k] = n;
    }
    return out;
  };

  const currentChapter =
    typeof raw.currentChapter === "string" && chapterKeys.has(raw.currentChapter)
      ? raw.currentChapter
      : base.currentChapter;

  const passedChapters = Array.isArray(raw.passedChapters)
    ? [...new Set(raw.passedChapters.filter((k): k is string => typeof k === "string" && chapterKeys.has(k)))]
    : base.passedChapters;

  const visitedAreas = Array.isArray(raw.visitedAreas)
    ? [...new Set(raw.visitedAreas.filter((k): k is string => typeof k === "string" && areaKeys.has(k)))]
    : base.visitedAreas;

  const stateAxes = { ...base.stateAxes };
  if (raw.stateAxes && typeof raw.stateAxes === "object" && !Array.isArray(raw.stateAxes)) {
    for (const [k, v] of Object.entries(raw.stateAxes)) {
      if (typeof v === "string") stateAxes[k] = v;
    }
  }

  const preferences = { ...base.preferences };
  if (raw.preferences && typeof raw.preferences === "object" && !Array.isArray(raw.preferences)) {
    Object.assign(preferences, raw.preferences);
  }

  return {
    currentChapter,
    passedChapters,
    checkedTasks:
      "checkedTasks" in raw ? asBoolMap(raw.checkedTasks, base.checkedTasks) : base.checkedTasks,
    checkedCollectibles:
      "checkedCollectibles" in raw
        ? asBoolMap(raw.checkedCollectibles, base.checkedCollectibles)
        : base.checkedCollectibles,
    checkedTrophies:
      "checkedTrophies" in raw ? asBoolMap(raw.checkedTrophies, {}) : {},
    checkedEggs: "checkedEggs" in raw ? asBoolMap(raw.checkedEggs, {}) : {},
    capabilities:
      "capabilities" in raw ? asBoolMap(raw.capabilities, base.capabilities) : base.capabilities,
    revealedCapabilities:
      "revealedCapabilities" in raw ? asBoolMap(raw.revealedCapabilities, {}) : {},
    visitedAreas,
    manualCounts: asNumMap(raw.manualCounts),
    stateAxes,
    preferences,
  };
}
