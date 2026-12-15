import type { GameNotesMap, GameProgressState } from "./types";

const GUEST_PREFIX = "questglass:guest:";

export interface GuestSnapshot {
  progress: Partial<GameProgressState>;
  notes?: GameNotesMap;
  updatedAt: string;
}

export function guestStorageKey(slug: string): string {
  return `${GUEST_PREFIX}${slug}`;
}

export function loadGuestSnapshot(slug: string): GuestSnapshot | null {
  try {
    const raw = localStorage.getItem(guestStorageKey(slug));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GuestSnapshot;
    if (!parsed || typeof parsed !== "object" || !parsed.progress) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveGuestSnapshot(slug: string, progress: GameProgressState, notes: GameNotesMap = {}) {
  try {
    const payload: GuestSnapshot = {
      progress,
      notes,
      updatedAt: new Date().toISOString(),
    };
    localStorage.setItem(guestStorageKey(slug), JSON.stringify(payload));
  } catch {
    // 忽略存储空间或隐私模式限制
  }
}

export function clearGuestSnapshot(slug: string) {
  try {
    localStorage.removeItem(guestStorageKey(slug));
  } catch {
    // 忽略
  }
}

export function hasNonEmptyGuestProgress(slug: string): boolean {
  const snap = loadGuestSnapshot(slug);
  if (!snap?.progress) return false;
  const p = snap.progress;
  const hasTasks = Object.keys(p.checkedTasks || {}).length > 0;
  const hasCols = Object.keys(p.checkedCollectibles || {}).length > 0;
  const hasTrophies = Object.keys(p.checkedTrophies || {}).length > 0;
  const hasEggs = Object.keys(p.checkedEggs || {}).length > 0;
  const hasCounts = Object.values(p.manualCounts || {}).some((n) => n > 0);
  return hasTasks || hasCols || hasTrophies || hasEggs || hasCounts;
}
