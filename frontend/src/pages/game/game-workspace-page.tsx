import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Award,
  BookOpen,
  Cloud,
  CloudOff,
  Compass,
  Eye,
  EyeOff,
  FolderKanban,
  HardDrive,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  Wrench,
} from "lucide-react";
import { toast } from "sonner";
import { GameMotifArt } from "@/components/game/game-motif-art";
import { Button } from "@/components/ui/button";
import { fetchGameBundle } from "@/lib/api/public";
import type { CollectibleItem, GameBundle, ModulesConfig, TaskItem } from "@/types/game";
import { resolveGameTheme, useThemeStore } from "@/store/theme-store";
import { useAuthStore } from "@/store/auth-store";
import { createDefaultProgress } from "@/features/progress/types";
import { useGameProgress } from "@/features/progress/use-game-progress";
import {
  applyCollectibleToggleWithSync,
  applyEggToggleWithSync,
  applyTaskToggleWithSync,
  applyTrophyToggleWithSync,
  createRuleEvaluator,
  type SyncChangeSummary,
} from "@/features/rule-engine/evaluate";
import {
  getSpoilerContext,
  getTaskLinkedItems,
  resolveLinkedProgressItem,
  type LinkedProgressItem,
} from "@/features/rule-engine/spoiler";
import { RouteView } from "@/components/guide/route-view";
import { TasksView } from "@/components/guide/tasks-view";
import { CollectionsView } from "@/components/guide/collections-view";
import { TrophiesView } from "@/components/guide/trophies-view";
import { EggsView } from "@/components/guide/eggs-view";
import { GearView } from "@/components/guide/gear-view";
import { GuidesSettingsView } from "@/components/guide/guides-settings-view";
import { GuideDetailDialog, type GuideDetailData } from "@/components/guide/detail-drawer";
import { MissionAlertDialog, type PendingMissionAlert } from "@/components/guide/mission-alert-dialog";
import { GuestMergeDialog } from "@/components/guide/guest-merge-dialog";
import { SlotManagerDialog } from "@/components/guide/slot-manager-dialog";

type ModuleTabKey = "route" | "tasks" | "collections" | "trophies" | "eggs" | "gear" | "guides";

export function GameWorkspacePage() {
  const { slug = "" } = useParams();
  const { user, openAuthDialog } = useAuthStore();
  const { applyGameTheme } = useThemeStore();

  const chapterHeader = useRef<HTMLElement>(null);
  const [bundle, setBundle] = useState<GameBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState("");
  const [activeTab, setActiveTab] = useState<ModuleTabKey>("route");
  const [detail, setDetail] = useState<GuideDetailData | null>(null);
  const [pendingAlert, setPendingAlert] = useState<PendingMissionAlert | null>(null);
  const [slotDialogOpen, setSlotDialogOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setErrorMsg("");
    fetchGameBundle(slug)
      .then((res) => {
        if (cancelled) return;
        setBundle(res);
        applyGameTheme(res.game.themeConfig, res.game.slug);
        const mod = res.game.modulesConfig;
        if (mod?.route) setActiveTab("route");
        else if (mod?.tasks) setActiveTab("tasks");
        else if (mod?.collections) setActiveTab("collections");
        else setActiveTab("guides");
      })
      .catch(() => {
        if (!cancelled) setErrorMsg("未找到该游戏或尚未开放访问");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug, applyGameTheme]);

  const {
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
    resolveGuestMerge,
  } = useGameProgress(bundle);

  const evaluator = useMemo(
    () => (bundle ? createRuleEvaluator(bundle, progress) : null),
    [bundle, progress]
  );

  const tabs = useMemo(() => {
    if (!bundle) return [];
    const m: ModulesConfig = bundle.game.modulesConfig || {
      route: true,
      tasks: true,
      collections: false,
      trophies: false,
      eggs: false,
      gear: false,
      guides: true,
    };
    const list: Array<{ key: ModuleTabKey; label: string; icon: typeof Compass }> = [];
    if (m.route) list.push({ key: "route", label: "路线与章节", icon: Compass });
    if (m.tasks) list.push({ key: "tasks", label: "全部任务", icon: Search });
    if (m.collections) list.push({ key: "collections", label: "收集进度", icon: BookOpen });
    if (m.trophies) list.push({ key: "trophies", label: "奖杯攻略", icon: Award });
    if (m.eggs) list.push({ key: "eggs", label: "彩蛋任务", icon: Sparkles });
    if (m.gear) list.push({ key: "gear", label: "道具与条件", icon: Wrench });
    if (m.guides !== false) list.push({ key: "guides", label: "技巧与设置", icon: Settings });
    return list;
  }, [bundle]);

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="glass-panel h-36 animate-pulse rounded-3xl" />
        <div className="glass-panel h-96 animate-pulse rounded-3xl" />
      </div>
    );
  }

  if (errorMsg || !bundle || !evaluator) {
    return (
      <div className="glass-panel mx-auto max-w-xl space-y-4 rounded-3xl p-8 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-rose-300" />
        <h2 className="text-xl font-bold text-white">{errorMsg || "加载失败"}</h2>
        <Button asChild variant="secondary">
          <Link to="/">返回游戏大厅</Link>
        </Button>
      </div>
    );
  }

  const activeSlot = slots.find((s) => s.id === activeSlotId);
  const ageAxis = (bundle.game.stateAxes || []).find((a) => a.key === "form");
  const showAgeSwitch = Boolean(
    ageAxis && (!ageAxis.unlockCapability || evaluator.known(ageAxis.unlockCapability))
  );

  function scrollToChapter() {
    requestAnimationFrame(() => chapterHeader.current?.scrollIntoView?.({ block: "start" }));
  }

  function handleSelectChapter(chapterKey: string, regionKey?: string) {
    if (!bundle || !evaluator) return;
    const ch = bundle.chapters.find((c) => c.key === chapterKey);
    if (!ch || !evaluator.chapterVisible(ch)) return;
    const visibleAreas = (ch.areaKeys || []).filter((ak) => {
      const a = bundle.areas.find((x) => x.key === ak);
      return a && evaluator.areaVisible(a);
    });
    const nextRegion =
      regionKey && visibleAreas.includes(regionKey) ? regionKey : visibleAreas[0] || "";
    updateProgress((prev) => ({
      ...prev,
      currentChapter: chapterKey,
      preferences: { ...prev.preferences, region: nextRegion },
    }));
    setActiveTab("route");
    scrollToChapter();
  }

  function notifySyncSummary(summary: SyncChangeSummary | null) {
    if (!summary) return;
    const parts: string[] = [];
    if (summary.unlockedTrophyTitles.length > 0) {
      parts.push(`解锁奖杯：${summary.unlockedTrophyTitles.join("、")}`);
    }
    if (summary.syncedTaskTitles.length > 0) {
      parts.push(`同步任务：${summary.syncedTaskTitles.join("、")}`);
    }
    if (summary.syncedEggTitles.length > 0) {
      parts.push(`同步彩蛋：${summary.syncedEggTitles.join("、")}`);
    }
    if (summary.syncedCollectibleTitles.length > 0) {
      parts.push(`同步收集：${summary.syncedCollectibleTitles.join("、")}`);
    }
    if (summary.updatedGoals.length > 0) {
      parts.push(`同步计数：${summary.updatedGoals.join("、")}`);
    }
    if (parts.length > 0) {
      toast.success("已自动联动更新关联进度", {
        description: parts.join(" · "),
      });
    }
  }

  function handleToggleTask(task: TaskItem, checked: boolean) {
    if (!bundle) return;
    const alert = checked ? task.rulePayload?.preCheckAlert : undefined;
    const isIrreversible = Boolean(task.rulePayload?.isIrreversible);
    if (checked && progress.checkedTasks[task.key] !== true) {
      const linkedItems = getTaskLinkedItems(bundle, progress, task);
      const hasChecklist = linkedItems.length > 0;
      const missing = linkedItems.filter((item) => !item.checked);
      const needsReview = missing.some((item) =>
        isIrreversible || alert?.chapterEnd || item.impact.affectsTrophy || item.impact.affectsEnding
      );
      // 关联项全部核对后直接推进。没有核对清单的独立不可逆警告仍保留。
      const standaloneWarning = !hasChecklist && (isIrreversible || alert?.chapterEnd);
      if (alert && !alert.cueOnly && (needsReview || standaloneWarning)) {
        setPendingAlert({
          taskKey: task.key,
          taskTitle: task.title,
          label: alert.label,
          detail: alert.detail,
          pointKeys: linkedItems.map((item) => item.key),
          isIrreversible,
          irreversibleNote: task.rulePayload?.irreversibleNote,
        });
        return;
      }
      if (!alert && isIrreversible && (!hasChecklist || missing.length > 0)) {
        setPendingAlert({
          taskKey: task.key,
          taskTitle: task.title,
          label: `${task.title}（不可逆节点）`,
          detail: "推进本节点前建议确认已另存独立手动存档，避免后续无法回溯。",
          pointKeys: [],
          isIrreversible: true,
          irreversibleNote: task.rulePayload?.irreversibleNote,
        });
        return;
      }
    }
    let summary: SyncChangeSummary | null = null;
    updateProgress((prev) => {
      const res = applyTaskToggleWithSync(bundle, prev, task, checked);
      summary = res.summary;
      return res.nextState;
    });
    notifySyncSummary(summary);
  }

  function handleToggleLinkedItem(item: LinkedProgressItem, checked: boolean) {
    if (!bundle) return;
    if (item.kind === "collectible" && item.collectible) {
      handleToggleCollectible(item.collectible, checked);
      return;
    }
    if (item.kind === "egg" && item.eggProgressKey) {
      handleToggleEgg(item.eggProgressKey, checked);
      return;
    }
    if (item.kind === "task" && item.task) {
      let summary: SyncChangeSummary | null = null;
      const targetTask = item.task;
      updateProgress((prev) => {
        const res = applyTaskToggleWithSync(bundle, prev, targetTask, checked);
        summary = res.summary;
        return res.nextState;
      });
      notifySyncSummary(summary);
    }
  }

  function handleToggleSpoilerFree(nextEnabled: boolean) {
    updateProgress((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, spoilerFree: nextEnabled },
    }));
    toast.success(
      nextEnabled ? "已开启防剧透模式（隐藏后续章节与结局剧透）" : "已关闭防剧透模式（展示全章节与完整剧透内容）"
    );
  }

  function handleToggleCollectible(entry: CollectibleItem, checked: boolean) {
    if (!bundle) return;
    let summary: SyncChangeSummary | null = null;
    updateProgress((prev) => {
      const res = applyCollectibleToggleWithSync(bundle, prev, entry, checked);
      summary = res.summary;
      return res.nextState;
    });
    notifySyncSummary(summary);
  }

  function handleToggleEgg(progressKey: string, checked: boolean) {
    if (!bundle) return;
    let summary: SyncChangeSummary | null = null;
    updateProgress((prev) => {
      const res = applyEggToggleWithSync(bundle, prev, progressKey, checked);
      summary = res.summary;
      return res.nextState;
    });
    notifySyncSummary(summary);
  }

  function handleToggleTrophy(trophyKey: string, checked: boolean) {
    if (!bundle) return;
    let summary: SyncChangeSummary | null = null;
    updateProgress((prev) => {
      const res = applyTrophyToggleWithSync(bundle, prev, trophyKey, checked);
      summary = res.summary;
      return res.nextState;
    });
    notifySyncSummary(summary);
  }

  function handleAdvanceStage() {
    if (!bundle || !evaluator) return;
    const cur = bundle.chapters.find((c) => c.key === progress.currentChapter);
    if (!cur) return;
    const alreadyPassed = progress.passedChapters.includes(cur.key);
    if (!alreadyPassed) {
      const missingMain = bundle.tasks.some(
        (t) => t.chapterKey === cur.key && t.taskType === "story" && !evaluator.taskDone(t)
      );
      if (
        missingMain &&
        !window.confirm("还有未勾选的主线目标。按游戏中的实际进度，确认已完成这个阶段吗？")
      ) {
        return;
      }
    }

    const nextPassed = alreadyPassed
      ? progress.passedChapters
      : [...progress.passedChapters, cur.key];
    const mainList = evaluator.mainChapters;
    const idx = mainList.findIndex((c) => c.key === cur.key);
    const following = mainList.slice(idx + 1);
    const nextChapter =
      cur.kind === "side"
        ? mainList[evaluator.storyProgressIndex()]
        : (alreadyPassed
            ? following[0]
            : following.find((item) => !nextPassed.includes(item.key))) || cur;

    updateProgress((prev) => ({
      ...prev,
      passedChapters: nextPassed,
      currentChapter: nextChapter.key,
    }));
    scrollToChapter();
  }

  const tasksDoneCount = (bundle.tasks || []).filter((t) => evaluator.taskDone(t)).length;
  const colsDoneCount = (bundle.collectibles || []).filter((c) => evaluator.collectionDone(c)).length;
  const trophiesList = bundle.trophies || [];
  const resolvedTheme = resolveGameTheme(bundle.game.themeConfig, bundle.game.slug);
  const spoilerCtx = getSpoilerContext(bundle, progress);
  const pendingAlertItems: LinkedProgressItem[] = pendingAlert
    ? pendingAlert.pointKeys
        .map((pk) => resolveLinkedProgressItem(bundle, progress, pk))
        .filter((item): item is LinkedProgressItem => Boolean(item))
    : [];

  return (
    <div className="space-y-5 pb-20">
      {/* 游戏专属顶部 Hero 横幅：展示游戏本身的世界观配色与视觉纹样 */}
      <section
        className="relative overflow-hidden rounded-3xl border shadow-xl"
        style={{
          background: resolvedTheme.heroGradient,
          borderColor: resolvedTheme.borderColor,
        }}
      >
        <GameMotifArt
          variant="hero"
          motif={resolvedTheme.motif}
          primaryColor={resolvedTheme.primaryColor}
          secondaryColor={resolvedTheme.secondaryColor}
        />

        <div className="relative z-10 flex flex-col gap-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs text-[var(--qg-muted)]">
                <Link to="/" className="inline-flex items-center gap-1 transition hover:text-white">
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>返回大厅</span>
                </Link>
                {bundle.game.platforms && <span>· {bundle.game.platforms}</span>}
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                  {bundle.game.title}
                </h1>
                {bundle.game.subtitle && (
                  <span
                    className="rounded-full border px-3 py-0.5 text-xs font-medium"
                    style={{
                      borderColor: `color-mix(in srgb, ${resolvedTheme.primaryColor} 38%, transparent)`,
                      backgroundColor: `color-mix(in srgb, ${resolvedTheme.primaryColor} 14%, rgba(0,0,0,0.28))`,
                      color: resolvedTheme.primaryColor,
                    }}
                  >
                    {bundle.game.subtitle}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* 防剧透模式一键开关（默认开启） */}
              <Button
                size="sm"
                variant="secondary"
                onClick={() => handleToggleSpoilerFree(!spoilerCtx.enabled)}
                title={
                  spoilerCtx.enabled
                    ? "防剧透已开启：自动遮蔽后续章节与结局剧透，点击可关闭"
                    : "防剧透已关闭：当前展示全章节与完整内容，点击可重新开启"
                }
                className={`h-8 gap-1.5 rounded-full border px-3 text-xs transition ${
                  spoilerCtx.enabled
                    ? "border-emerald-400/45 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/30"
                    : "border-[var(--qg-border)] bg-black/25 text-slate-300 hover:bg-black/40"
                }`}
              >
                {spoilerCtx.enabled ? (
                  <EyeOff className="h-3.5 w-3.5 text-emerald-300" />
                ) : (
                  <Eye className="h-3.5 w-3.5 text-slate-400" />
                )}
                <span>{spoilerCtx.enabled ? "防剧透：已开" : "防剧透：已关"}</span>
              </Button>

              {/* 时之笛：少年 / 成年切换拨杆 */}
              {showAgeSwitch && ageAxis && (
                <div className="inline-flex items-center gap-1 rounded-full border border-[var(--qg-border)] bg-black/30 p-1">
                  <span className="px-2 text-[11px] text-[var(--qg-muted)]">{ageAxis.label}</span>
                  {(ageAxis.options || []).map((opt) => {
                    const active = (progress.stateAxes?.form || "c") === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() =>
                          updateProgress((prev) => ({
                            ...prev,
                            stateAxes: { ...prev.stateAxes, form: opt.value },
                          }))
                        }
                        className="rounded-full px-3 py-1 text-xs font-semibold transition"
                        style={
                          active
                            ? {
                                backgroundColor: "var(--qg-primary)",
                                color: "var(--qg-accent-fg)",
                              }
                            : { color: "var(--qg-muted)" }
                        }
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 存档槽与同步状态胶囊 */}
              {user ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setSlotDialogOpen(true)}
                  className="h-8 gap-1.5 rounded-full border border-[var(--qg-border)] bg-black/25 px-3 text-xs text-white hover:bg-black/40"
                >
                  <FolderKanban className="h-3.5 w-3.5" style={{ color: "var(--qg-primary)" }} />
                  <span className="max-w-[120px] truncate">
                    {activeSlot?.slotName || "默认存档"}
                  </span>
                  {syncStatus === "saving" ? (
                    <RefreshCw className="h-3 w-3 animate-spin text-amber-300" />
                  ) : syncStatus === "conflict" ? (
                    <CloudOff className="h-3 w-3 text-rose-300" />
                  ) : (
                    <Cloud className="h-3 w-3" style={{ color: "var(--qg-secondary)" }} />
                  )}
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => openAuthDialog("login")}
                  className="h-8 gap-1.5 rounded-full border border-[var(--qg-border)] bg-black/25 px-3 text-xs text-slate-200 hover:bg-black/40"
                >
                  <HardDrive className="h-3.5 w-3.5" style={{ color: "var(--qg-primary)" }} />
                  <span>游客临时保存 · 点击登录上云</span>
                </Button>
              )}
            </div>
          </div>

          {/* 统计胶囊与模块 Tab */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--qg-border)] pt-3">
            <div className="flex flex-wrap gap-1.5">
              {tabs.map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setActiveTab(t.key)}
                    className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      active
                        ? "border-transparent shadow"
                        : "border-[var(--qg-border)] bg-black/25 text-slate-200 hover:bg-black/40"
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: "var(--qg-primary)",
                            color: "var(--qg-accent-fg)",
                          }
                        : undefined
                    }
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{t.label}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 font-mono text-xs text-[var(--qg-muted)]">
              <span className="rounded-full border border-[var(--qg-border)] bg-black/25 px-2.5 py-0.5 text-slate-200">
                任务 {tasksDoneCount}/{(bundle.tasks || []).length}
              </span>
              <span className="rounded-full border border-[var(--qg-border)] bg-black/25 px-2.5 py-0.5 text-slate-200">
                收集 {colsDoneCount}/{(bundle.collectibles || []).length}
              </span>
              {trophiesList.length > 0 && (
                <span className="rounded-full border border-[var(--qg-border)] bg-black/25 px-2.5 py-0.5 text-slate-200">
                  奖杯 {trophiesList.filter((t) => progress.checkedTrophies[t.key]).length}/
                  {trophiesList.length}
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 乐观锁 409 冲突提示条 */}
      {syncStatus === "conflict" && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-400/40 bg-rose-500/15 px-4 py-3 text-xs text-rose-100">
          <span>检测到其他窗口或设备已保存较新的云端进度，当前修改未覆盖写入。</span>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => setActiveTab("guides")}>
              去导出当前 JSON 备份
            </Button>
            <Button size="sm" onClick={() => void reloadFromServer()}>
              拉取最新云端存档
            </Button>
          </div>
        </div>
      )}

      {/* 模块主体内容 */}
      {activeTab === "route" && (
        <RouteView
          chapterHeader={chapterHeader}
          key={`${activeSlotId}:${progress.currentChapter}:${progress.preferences.region || ""}:${evaluator.form}`}
          bundle={bundle}
          progress={progress}
          notes={notes}
          evaluator={evaluator}
          onSelectChapter={handleSelectChapter}
          onSelectRegion={(rk) => {
            updateProgress((prev) => ({
              ...prev,
              preferences: { ...prev.preferences, region: rk },
            }));
            scrollToChapter();
          }}
          onToggleTask={handleToggleTask}
          onToggleCollectible={handleToggleCollectible}
          onToggleEgg={handleToggleEgg}
          onToggleLinkedItem={handleToggleLinkedItem}
          spoilerCtx={spoilerCtx}
          onToggleSpoilerFree={handleToggleSpoilerFree}
          onAdvanceStage={handleAdvanceStage}
          onUnpassStage={(ck) =>
            updateProgress((prev) => ({
              ...prev,
              passedChapters: prev.passedChapters.filter((k) => k !== ck),
            }))
          }
          onNoteChange={updateNote}
          onOpenDetail={setDetail}
          onOpenCollectionsTab={() => setActiveTab("collections")}
        />
      )}

      {activeTab === "tasks" && (
        <TasksView
          bundle={bundle}
          progress={progress}
          evaluator={evaluator}
          spoilerCtx={spoilerCtx}
          onToggleSpoilerFree={handleToggleSpoilerFree}
          onToggleTask={handleToggleTask}
          onToggleLinkedItem={handleToggleLinkedItem}
          onJumpToChapter={(ck) => handleSelectChapter(ck)}
          onOpenDetail={setDetail}
        />
      )}

      {activeTab === "collections" && (
        <CollectionsView
          key={activeSlotId}
          bundle={bundle}
          progress={progress}
          evaluator={evaluator}
          spoilerCtx={spoilerCtx}
          onToggleSpoilerFree={handleToggleSpoilerFree}
          onToggleCollectible={handleToggleCollectible}
          onUpdateManualCount={(gk, val) =>
            updateProgress((prev) => ({
              ...prev,
              manualCounts: { ...prev.manualCounts, [gk]: val },
            }))
          }
          onUpdateVisibleCategories={(cats) =>
            updateProgress((prev) => ({
              ...prev,
              preferences: { ...prev.preferences, visibleCategories: cats },
            }))
          }
          onJumpToArea={(ak) => {
            const candidate =
              bundle.chapters.find(
                (c) => evaluator.chapterVisible(c) && c.areaKeys?.[0] === ak
              ) ||
              bundle.chapters.find(
                (c) => evaluator.chapterVisible(c) && c.areaKeys?.includes(ak)
              );
            if (candidate) {
              handleSelectChapter(candidate.key, ak);
            }
          }}
        />
      )}

      {activeTab === "trophies" && (
        <TrophiesView
          bundle={bundle}
          progress={progress}
          spoilerFree={spoilerCtx.enabled}
          onToggleSpoilerFree={handleToggleSpoilerFree}
          onToggleTrophy={handleToggleTrophy}
          onToggleShowHidden={(show) =>
            updateProgress((prev) => ({
              ...prev,
              preferences: { ...prev.preferences, showHiddenTrophies: show },
            }))
          }
          onOpenDetail={setDetail}
        />
      )}

      {activeTab === "eggs" && (
        <EggsView
          bundle={bundle}
          progress={progress}
          spoilerCtx={spoilerCtx}
          onToggleSpoilerFree={handleToggleSpoilerFree}
          onToggleEgg={handleToggleEgg}
          onOpenDetail={setDetail}
        />
      )}

      {activeTab === "gear" && (
        <GearView
          bundle={bundle}
          progress={progress}
          evaluator={evaluator}
          onToggleCapability={(key, checked) =>
            updateProgress((prev) => {
              const nextCaps = { ...prev.capabilities };
              if (checked) nextCaps[key] = true;
              else delete nextCaps[key];
              const nextAxes = { ...prev.stateAxes };
              if (key === "ageTravel" && !checked) {
                nextAxes.form = evaluator.known("adultStart") ? "a" : "c";
              }
              return { ...prev, capabilities: nextCaps, stateAxes: nextAxes };
            })
          }
          onRevealCapability={(key) =>
            updateProgress((prev) => ({
              ...prev,
              revealedCapabilities: { ...prev.revealedCapabilities, [key]: true },
            }))
          }
        />
      )}

      {activeTab === "guides" && (
        <GuidesSettingsView
          bundle={bundle}
          progress={progress}
          notes={notes}
          onUpdatePreferences={(patch) =>
            updateProgress((prev) => ({
              ...prev,
              preferences: { ...prev.preferences, ...patch },
            }))
          }
          onReplaceAllState={(nextProg, nextNotes) => commitState(nextProg, nextNotes, true)}
          onResetProgress={() => commitState(createDefaultProgress(bundle), {}, true)}
        />
      )}

      <GuideDetailDialog
        detail={detail}
        bundle={bundle}
        progress={progress}
        spoilerFree={spoilerCtx.enabled}
        onToggleLinkedItem={handleToggleLinkedItem}
        onToggleTrophy={handleToggleTrophy}
        onClose={() => setDetail(null)}
      />

      <MissionAlertDialog
        alert={pendingAlert}
        items={pendingAlertItems}
        onToggleItem={handleToggleLinkedItem}
        onCheckAllAndConfirm={() => {
          if (pendingAlert) {
            const task = bundle.tasks.find((t) => t.key === pendingAlert.taskKey);
            let mergedSummary: SyncChangeSummary | null = null;
            updateProgress((prev) => {
              let cur = prev;
              for (const item of pendingAlertItems) {
                if (item.checked) continue;
                if (item.kind === "collectible" && item.collectible) {
                  cur = applyCollectibleToggleWithSync(bundle, cur, item.collectible, true).nextState;
                } else if (item.kind === "egg" && item.eggProgressKey) {
                  cur = applyEggToggleWithSync(bundle, cur, item.eggProgressKey, true).nextState;
                } else if (item.kind === "task" && item.task) {
                  cur = applyTaskToggleWithSync(bundle, cur, item.task, true).nextState;
                }
              }
              if (task) {
                const res = applyTaskToggleWithSync(bundle, cur, task, true);
                mergedSummary = res.summary;
                return res.nextState;
              }
              return cur;
            });
            notifySyncSummary(mergedSummary);
          }
          setPendingAlert(null);
        }}
        onCancel={() => setPendingAlert(null)}
        onConfirm={() => {
          if (pendingAlert) {
            const task = bundle.tasks.find((t) => t.key === pendingAlert.taskKey);
            if (task) {
              let summary: SyncChangeSummary | null = null;
              updateProgress((prev) => {
                const res = applyTaskToggleWithSync(bundle, prev, task, true);
                summary = res.summary;
                return res.nextState;
              });
              notifySyncSummary(summary);
            }
          }
          setPendingAlert(null);
        }}
      />

      <GuestMergeDialog
        open={guestMergePromptOpen}
        gameTitle={bundle.game.title}
        onResolve={resolveGuestMerge}
        onClose={() => setGuestMergePromptOpen(false)}
      />

      <SlotManagerDialog
        open={slotDialogOpen}
        slots={slots}
        activeSlotId={activeSlotId}
        onClose={() => setSlotDialogOpen(false)}
        onSwitch={switchSlot}
        onCreate={(name) => createNewSlot(name)}
        onRename={renameSlot}
        onDelete={removeSlot}
      />
    </div>
  );
}
