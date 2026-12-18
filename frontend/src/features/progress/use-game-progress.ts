import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api/client";
import {
  createGameSlot,
  deleteGameSlot,
  fetchGameSlots,
  saveGameSlotState,
  updateGameSlotMeta,
  type SaveSlotDTO,
} from "@/lib/api/progress";
import type { GameBundle } from "@/types/game";
import { useAuthStore } from "@/store/auth-store";
import {
  createDefaultProgress,
  createEmptyProgress,
  normalizeProgressState,
  type GameNotesMap,
  type GameProgressState,
} from "./types";
import {
  clearGuestSnapshot,
  hasNonEmptyGuestProgress,
  loadGuestSnapshot,
  saveGuestSnapshot,
} from "./guest-storage";

export type SyncStatus = "guest" | "loading" | "synced" | "saving" | "conflict" | "error";

export function useGameProgress(bundle: GameBundle | null) {
  const { user } = useAuthStore();
  const slug = bundle?.game.slug || "";

  const [slots, setSlots] = useState<SaveSlotDTO[]>([]);
  const [activeSlotId, setActiveSlotId] = useState<string>("");
  const [progress, setProgress] = useState<GameProgressState>(() =>
    bundle ? createDefaultProgress(bundle) : createEmptyProgress()
  );
  const [notes, setNotes] = useState<GameNotesMap>({});
  const [syncStatus, setSyncStatus] = useState<SyncStatus>(user ? "loading" : "guest");
  const [guestMergePromptOpen, setGuestMergePromptOpen] = useState(false);

  const revisionRef = useRef(1);
  const debounceTimerRef = useRef<number | null>(null);
  const pendingPayloadRef = useRef<{
    slotId: string;
    progress: GameProgressState;
    notes: GameNotesMap;
  } | null>(null);

  const applySlotState = useCallback(
    (slot: SaveSlotDTO, currentBundle: GameBundle) => {
      setActiveSlotId(slot.id);
      revisionRef.current = slot.revision;
      setProgress(normalizeProgressState(slot.progress, currentBundle));
      setNotes(slot.notes || {});
      setSyncStatus("synced");
    },
    []
  );

  // 加载游客本地进度或登录用户云端存档槽
  const reloadFromServer = useCallback(async () => {
    if (!bundle) return;
    if (!user) {
      const snap = loadGuestSnapshot(bundle.game.slug);
      setSlots([]);
      setActiveSlotId("");
      setProgress(normalizeProgressState(snap?.progress, bundle));
      setNotes(snap?.notes || {});
      setSyncStatus("guest");
      setGuestMergePromptOpen(false);
      return;
    }

    setSyncStatus("loading");
    // 异步拉取云端存档期间先以默认进度兜底，避免首次拿到 bundle 瞬间进度子字段为空
    setProgress((prev) =>
      prev && typeof prev.checkedTasks === "object" && prev.checkedTasks !== null && prev.currentChapter
        ? prev
        : createDefaultProgress(bundle)
    );
    try {
      const res = await fetchGameSlots(bundle.game.slug);
      const list = res.slots || [];
      setSlots(list);
      const active = list.find((s) => s.isActive) || list[0];
      if (active) {
        applySlotState(active, bundle);
      }
      if (hasNonEmptyGuestProgress(bundle.game.slug)) {
        setGuestMergePromptOpen(true);
      }
    } catch {
      setSyncStatus("error");
      toast.error("读取云端存档失败，请稍后重试");
    }
  }, [bundle, user, applySlotState]);

  useEffect(() => {
    if (debounceTimerRef.current) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    pendingPayloadRef.current = null;
    void reloadFromServer();
  }, [reloadFromServer]);

  const flushCloudSave = useCallback(async () => {
    if (!user || !slug || !pendingPayloadRef.current) return;
    const payload = pendingPayloadRef.current;
    pendingPayloadRef.current = null;
    setSyncStatus("saving");
    try {
      const updated = await saveGameSlotState(slug, payload.slotId, {
        revision: revisionRef.current,
        progress: payload.progress as unknown as Record<string, unknown>,
        notes: payload.notes,
      });
      revisionRef.current = updated.revision;
      setSlots((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
      if (!pendingPayloadRef.current) {
        setSyncStatus("synced");
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setSyncStatus("conflict");
        toast.error("检测到其他设备保存了更新进度，请刷新云端数据或先导出当前修改");
        return;
      }
      setSyncStatus("error");
    }
  }, [user, slug]);

  const commitState = useCallback(
    (nextProgress: GameProgressState, nextNotes: GameNotesMap = notes, immediate = false) => {
      if (!bundle) return;
      setProgress(nextProgress);
      setNotes(nextNotes);

      if (!user) {
        saveGuestSnapshot(bundle.game.slug, nextProgress, nextNotes);
        setSyncStatus("guest");
        return;
      }

      if (!activeSlotId) return;
      pendingPayloadRef.current = {
        slotId: activeSlotId,
        progress: nextProgress,
        notes: nextNotes,
      };
      setSyncStatus("saving");

      if (debounceTimerRef.current) {
        window.clearTimeout(debounceTimerRef.current);
        debounceTimerRef.current = null;
      }
      if (immediate) {
        void flushCloudSave();
      } else {
        debounceTimerRef.current = window.setTimeout(() => {
          debounceTimerRef.current = null;
          void flushCloudSave();
        }, 450);
      }
    },
    [bundle, notes, user, activeSlotId, flushCloudSave]
  );

  const updateProgress = useCallback(
    (updater: GameProgressState | ((prev: GameProgressState) => GameProgressState), immediate = false) => {
      const next = typeof updater === "function" ? updater(progress) : updater;
      commitState(next, notes, immediate);
    },
    [progress, notes, commitState]
  );

  const updateNote = useCallback(
    (chapterKey: string, content: string) => {
      if (!user) return;
      const nextNotes = { ...notes, [chapterKey]: content };
      commitState(progress, nextNotes, false);
    },
    [user, notes, progress, commitState]
  );

  const switchSlot = useCallback(
    async (slotId: string) => {
      if (!bundle || !user || slotId === activeSlotId) return;
      try {
        const updated = await updateGameSlotMeta(bundle.game.slug, slotId, { isActive: true });
        setSlots((prev) =>
          prev.map((s) => ({ ...s, isActive: s.id === updated.id, ...(s.id === updated.id ? updated : {}) }))
        );
        applySlotState(updated, bundle);
        toast.success(`已切换到存档「${updated.slotName}」`);
      } catch {
        toast.error("切换存档失败");
      }
    },
    [bundle, user, activeSlotId, applySlotState]
  );

  const createNewSlot = useCallback(
    async (slotName: string, initialProgress?: GameProgressState, initialNotes?: GameNotesMap) => {
      if (!bundle || !user) return;
      try {
        const created = await createGameSlot(bundle.game.slug, {
          slotName,
          setActive: true,
          progress: (initialProgress || createDefaultProgress(bundle)) as unknown as Record<string, unknown>,
          notes: initialNotes || {},
        });
        setSlots((prev) => [...prev.map((s) => ({ ...s, isActive: false })), created]);
        applySlotState(created, bundle);
        toast.success(`已创建并切换到存档「${created.slotName}」`);
      } catch {
        toast.error("创建存档失败");
      }
    },
    [bundle, user, applySlotState]
  );

  const renameSlot = useCallback(
    async (slotId: string, newName: string) => {
      if (!bundle || !user || !newName.trim()) return;
      try {
        const updated = await updateGameSlotMeta(bundle.game.slug, slotId, {
          slotName: newName.trim(),
        });
        setSlots((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
        toast.success("存档已重命名");
      } catch {
        toast.error("重命名失败");
      }
    },
    [bundle, user]
  );

  const removeSlot = useCallback(
    async (slotId: string) => {
      if (!bundle || !user || slots.length <= 1) return;
      try {
        await deleteGameSlot(bundle.game.slug, slotId);
        await reloadFromServer();
        toast.success("存档已删除");
      } catch {
        toast.error("删除存档失败");
      }
    },
    [bundle, user, slots.length, reloadFromServer]
  );

  // 将游客本地进度合并到当前云端存档或另存为新槽位
  const resolveGuestMerge = useCallback(
    async (action: "merge" | "new-slot" | "discard") => {
      if (!bundle || !user) return;
      const snap = loadGuestSnapshot(bundle.game.slug);
      setGuestMergePromptOpen(false);
      if (!snap || action === "discard") {
        clearGuestSnapshot(bundle.game.slug);
        return;
      }

      const guestProg = normalizeProgressState(snap.progress, bundle);
      if (action === "new-slot") {
        await createNewSlot("游客迁移存档", guestProg, snap.notes || {});
        clearGuestSnapshot(bundle.game.slug);
        return;
      }

      const merged: GameProgressState = {
        ...progress,
        checkedTasks: { ...progress.checkedTasks, ...guestProg.checkedTasks },
        checkedCollectibles: { ...progress.checkedCollectibles, ...guestProg.checkedCollectibles },
        checkedTrophies: { ...progress.checkedTrophies, ...guestProg.checkedTrophies },
        checkedEggs: { ...progress.checkedEggs, ...guestProg.checkedEggs },
        capabilities: { ...progress.capabilities, ...guestProg.capabilities },
        visitedAreas: [...new Set([...progress.visitedAreas, ...guestProg.visitedAreas])],
        manualCounts: { ...progress.manualCounts },
      };
      for (const [k, v] of Object.entries(guestProg.manualCounts)) {
        merged.manualCounts[k] = Math.max(merged.manualCounts[k] || 0, v);
      }
      commitState(merged, notes, true);
      clearGuestSnapshot(bundle.game.slug);
      toast.success("本地游客进度已合并上云");
    },
    [bundle, user, progress, notes, createNewSlot, commitState]
  );

  return {
    slots,
    activeSlotId,
    progress,
    notes,
    syncStatus,
    guestMergePromptOpen,
    setGuestMergePromptOpen,
    updateProgress,
    updateNote,
    commitState,
    switchSlot,
    createNewSlot,
    renameSlot,
    removeSlot,
    reloadFromServer,
    flushCloudSave,
    resolveGuestMerge,
  };
}
