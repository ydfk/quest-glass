import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Lock,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import type {
  CollectibleItem,
  GameBundle,
  TaskItem,
} from "@/types/game";
import type { GameNotesMap, GameProgressState } from "@/features/progress/types";
import type { createRuleEvaluator } from "@/features/rule-engine/evaluate";
import type { GuideDetailData } from "./detail-drawer";
import { useAuthStore } from "@/store/auth-store";

interface RouteViewProps {
  bundle: GameBundle;
  progress: GameProgressState;
  notes: GameNotesMap;
  evaluator: ReturnType<typeof createRuleEvaluator>;
  onSelectChapter: (chapterKey: string, regionKey?: string) => void;
  onSelectRegion: (regionKey: string) => void;
  onToggleTask: (task: TaskItem, checked: boolean) => void;
  onToggleCollectible: (entry: CollectibleItem, checked: boolean) => void;
  onToggleEgg: (progressKey: string, checked: boolean) => void;
  onAdvanceStage: () => void;
  onUnpassStage: (chapterKey: string) => void;
  onNoteChange: (chapterKey: string, content: string) => void;
  onOpenDetail: (detail: GuideDetailData) => void;
  onOpenCollectionsTab: () => void;
}

const PERIOD_LABEL: Record<string, string> = {
  n: "夜间",
  d: "白天",
  dawn: "黎明",
};

const STORY_SEGMENT_SIZE = 8;

export function RouteView({
  bundle,
  progress,
  notes,
  evaluator,
  onSelectChapter,
  onSelectRegion,
  onToggleTask,
  onToggleCollectible,
  onToggleEgg,
  onAdvanceStage,
  onUnpassStage,
  onNoteChange,
  onOpenDetail,
  onOpenCollectionsTab,
}: RouteViewProps) {
  const { user, siteConfig, openAuthDialog } = useAuthStore();
  const [openHints, setOpenHints] = useState<Record<string, boolean>>({});
  const [gtaTopic, setGtaTopic] = useState<"story" | "side" | "point" | "limited">("story");
  const [storySegment, setStorySegment] = useState(0);
  const [showCompletedFold, setShowCompletedFold] = useState(false);

  const chapter =
    bundle.chapters.find((c) => c.key === progress.currentChapter) || bundle.chapters[0];

  const mainChapters = bundle.chapters.filter((c) => c.kind !== "side");
  const sideChapters = bundle.chapters.filter((c) => c.kind === "side");

  const chapterTasks = useMemo(
    () => bundle.tasks.filter((t) => t.chapterKey === chapter?.key),
    [bundle.tasks, chapter?.key]
  );

  // 时之笛：按地区计算可收集数量角标
  const areaReadyCountMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!evaluator.isOcarina || progress.preferences.showCollectionMarkers === false) return map;
    for (const area of bundle.areas) {
      if (evaluator.areaVisible(area)) {
        map.set(area.key, evaluator.areaProgress(area).ready.length);
      }
    }
    return map;
  }, [bundle.areas, evaluator, progress.preferences.showCollectionMarkers]);

  const currentStageRegions = useMemo(() => {
    if (!chapter || !evaluator.isOcarina) return [];
    const keys = chapter.areaKeys || [];
    if (keys.length <= 1) return [];
    return keys
      .map((k) => bundle.areas.find((a) => a.key === k))
      .filter((a): a is NonNullable<typeof a> => Boolean(a && evaluator.areaVisible(a)));
  }, [chapter, bundle.areas, evaluator]);

  const activeRegionKey = useMemo(() => {
    if (!chapter) return "";
    const pref = progress.preferences.region || "";
    if (chapter.areaKeys?.includes(pref)) return pref;
    const firstVisible = (chapter.areaKeys || []).find((k) => {
      const a = bundle.areas.find((x) => x.key === k);
      return a && evaluator.areaVisible(a);
    });
    return firstVisible || chapter.areaKeys?.[0] || "";
  }, [chapter, progress.preferences.region, bundle.areas, evaluator]);

  const activeArea = bundle.areas.find((a) => a.key === activeRegionKey);
  const activeAreaStats = activeArea ? evaluator.areaProgress(activeArea) : null;

  // GTA6 / 标准模式子分类计算
  const storyTasks = useMemo(
    () => chapterTasks.filter((t) => t.taskType === "story"),
    [chapterTasks]
  );
  const sideTasks = useMemo(
    () => chapterTasks.filter((t) => t.taskType !== "story"),
    [chapterTasks]
  );
  const storySegments = useMemo(() => {
    const segs: TaskItem[][] = [];
    for (let i = 0; i < storyTasks.length; i += STORY_SEGMENT_SIZE) {
      segs.push(storyTasks.slice(i, i + STORY_SEGMENT_SIZE));
    }
    return segs;
  }, [storyTasks]);

  const safeSegmentIdx = Math.min(storySegment, Math.max(0, storySegments.length - 1));

  const visibleCategorySet = useMemo(() => {
    const arr = progress.preferences.visibleCategories;
    if (Array.isArray(arr)) return new Set(arr);
    return new Set(bundle.categories.filter((c) => c.defaultVisible !== false).map((c) => c.key));
  }, [progress.preferences.visibleCategories, bundle.categories]);

  const chapterPoints = useMemo(
    () =>
      bundle.collectibles.filter(
        (c) => c.chapterKey === chapter?.key && visibleCategorySet.has(c.categoryKey)
      ),
    [bundle.collectibles, chapter?.key, visibleCategorySet]
  );

  const chapterLimitedEggs = useMemo(
    () => bundle.eggs.filter((e) => e.chapterKey === chapter?.key && e.status === "limited"),
    [bundle.eggs, chapter?.key]
  );

  const toggleHint = (key: string) =>
    setOpenHints((prev) => ({ ...prev, [key]: !prev[key] }));

  function renderTaskCard(task: TaskItem) {
    const done = evaluator.taskDone(task);
    const synced = evaluator.isCategorySyncedForTask(task);
    const review = evaluator.taskReviewProgress(task);
    const period = task.rulePayload?.period;
    const alert = task.rulePayload?.preCheckAlert;
    const trophyKeys = task.rulePayload?.relatedTrophyKeys || [];
    const hintOpen = Boolean(openHints[task.key]);

    return (
      <div
        key={task.key}
        className={`glass-card rounded-2xl p-3.5 transition ${done ? "opacity-75" : ""}`}
      >
        <div className="flex items-start justify-between gap-3">
          <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
            <Checkbox
              checked={done}
              disabled={Boolean(review || synced)}
              onCheckedChange={(v) => onToggleTask(task, Boolean(v))}
              className="mt-0.5"
            />
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span
                  className={`text-sm font-medium ${done ? "line-through text-slate-400" : "text-white"}`}
                >
                  {task.title}
                </span>
                {task.isMissable && (
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] font-medium text-amber-200">
                    易错过
                  </span>
                )}
                {period && PERIOD_LABEL[period] && (
                  <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] text-indigo-200">
                    {PERIOD_LABEL[period]}
                  </span>
                )}
                {review && (
                  <span className="rounded-full bg-white/10 px-2 py-0.5 font-mono text-[10px] text-slate-200">
                    {review.done}/{review.total}
                  </span>
                )}
                {synced && (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                    已同步
                  </span>
                )}
              </div>
              {task.introduction && (
                <p className="text-xs text-slate-400">{task.introduction}</p>
              )}
            </div>
          </label>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {alert && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() =>
                  onOpenDetail({
                    title: alert.label,
                    subtitle: task.title,
                    text: alert.detail,
                  })
                }
                className="h-7 gap-1 rounded-full bg-amber-500/15 px-2.5 text-[11px] text-amber-200 hover:bg-amber-500/25"
              >
                <AlertTriangle className="h-3 w-3" />
                <span>{alert.label}</span>
              </Button>
            )}
            {trophyKeys.map((tk) => {
              const trophy = bundle.trophies.find((t) => t.key === tk);
              if (!trophy) return null;
              return (
                <Button
                  key={tk}
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    onOpenDetail({
                      title: trophy.title,
                      subtitle: `奖杯 · ${trophy.groupLabel || trophy.groupKey || ""}`,
                      text: trophy.hint,
                      links: trophy.sourceUrl ? [{ label: "参考攻略", url: trophy.sourceUrl }] : [],
                    })
                  }
                  className="h-7 gap-1 rounded-full bg-fuchsia-500/15 px-2.5 text-[11px] text-fuchsia-200 hover:bg-fuchsia-500/25"
                >
                  <Award className="h-3 w-3" />
                  <span>{trophy.title}</span>
                </Button>
              );
            })}
            {task.hint && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => toggleHint(task.key)}
                className="h-7 rounded-full border border-white/10 bg-white/5 px-2.5 text-[11px] text-slate-200 hover:bg-white/10"
              >
                {hintOpen ? "收起提示" : "查看提示"}
              </Button>
            )}
          </div>
        </div>

        {hintOpen && task.hint && (
          <div className="mt-2.5 rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-xs leading-relaxed text-slate-200">
            {task.hint}
            {task.sourceUrl && (
              <a
                href={task.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ml-2 text-sky-300 underline"
              >
                参考攻略 ↗
              </a>
            )}
          </div>
        )}
      </div>
    );
  }

  function renderCollectibleRow(entry: CollectibleItem) {
    const done = evaluator.collectionDone(entry);
    const implied = evaluator.isOcarina && entry.abilityKey ? evaluator.gearImplied(entry.abilityKey) : false;
    const hintOpen = Boolean(openHints[`col-${entry.key}`]);
    const cat = bundle.categories.find((c) => c.key === entry.categoryKey);
    const sameAreaKind = bundle.collectibles.filter(
      (c) => c.areaKey === entry.areaKey && c.categoryKey === entry.categoryKey
    );
    const displayTitle =
      entry.title ||
      (sameAreaKind.length > 1
        ? `${cat?.title || entry.categoryKey} ${sameAreaKind.findIndex((x) => x.key === entry.key) + 1}`
        : cat?.title || entry.categoryKey);

    return (
      <div
        key={entry.key}
        className={`glass-card rounded-2xl p-3 transition ${done ? "opacity-75" : ""}`}
      >
        <div className="flex items-start justify-between gap-2">
          <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
            <Checkbox
              checked={done}
              disabled={implied}
              onCheckedChange={(v) => onToggleCollectible(entry, Boolean(v))}
              className="mt-0.5"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className={`text-sm ${done ? "line-through text-slate-400" : "text-slate-100"}`}>
                  {displayTitle}
                </span>
                {entry.period && PERIOD_LABEL[entry.period] && (
                  <span className="rounded-full bg-indigo-500/20 px-2 py-0.5 text-[10px] text-indigo-200">
                    {PERIOD_LABEL[entry.period]}
                  </span>
                )}
                {entry.isMissable && (
                  <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-[10px] text-amber-200">
                    易错过
                  </span>
                )}
                {implied && (
                  <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] text-emerald-300">
                    已同步
                  </span>
                )}
              </div>
              {entry.englishTitle && (
                <p className="text-[11px] text-slate-400">{entry.englishTitle}</p>
              )}
            </div>
          </label>
          {entry.hint && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => toggleHint(`col-${entry.key}`)}
              className="h-7 shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 text-[11px] text-slate-200"
            >
              {hintOpen ? "收起" : "位置提示"}
            </Button>
          )}
        </div>
        {hintOpen && entry.hint && (
          <p className="mt-2 rounded-xl bg-black/25 px-3 py-2 text-xs leading-relaxed text-slate-200">
            {entry.hint}
          </p>
        )}
      </div>
    );
  }

  if (!chapter) {
    return <div className="glass-panel rounded-3xl p-8 text-center text-slate-400">暂无章节数据</div>;
  }

  const passed = progress.passedChapters.includes(chapter.key);
  const mainIndex = mainChapters.findIndex((c) => c.key === chapter.key);
  const isLastMain = mainIndex === mainChapters.length - 1;

  return (
    <div className="grid gap-5 lg:grid-cols-[270px_1fr]">
      {/* 左侧阶段/章节导航 */}
      <aside className="glass-panel h-fit rounded-3xl p-4 lg:sticky lg:top-24">
        <div className="mb-3 flex items-center justify-between">
          <span className="text-xs font-semibold tracking-wide" style={{ color: "var(--qg-primary)" }}>
            {evaluator.isOcarina ? "路线阶段" : "游玩章节"}
          </span>
          <span
            className="rounded-full border px-2 py-0.5 font-mono text-[11px]"
            style={{
              borderColor: "var(--qg-border)",
              backgroundColor: "var(--qg-raised)",
              color: "var(--qg-muted)",
            }}
          >
            {evaluator.isOcarina
              ? `${mainChapters.filter((c) => progress.passedChapters.includes(c.key)).length}/${mainChapters.length} 已推进`
              : `${mainChapters.length} 章`}
          </span>
        </div>

        <nav className="subtle-scroll max-h-[65vh] space-y-1.5 overflow-y-auto pr-1.5">
          {mainChapters.map((item, idx) => {
            const visible = evaluator.chapterVisible(item);
            const active = item.key === chapter.key;
            const itemPassed = progress.passedChapters.includes(item.key);
            const readyCount = evaluator.isOcarina
              ? (item.key === "cleanup"
                  ? bundle.areas
                      .filter((a) => evaluator.isAreaVisited(a))
                      .reduce((s, a) => s + (areaReadyCountMap.get(a.key) || 0), 0)
                  : (item.areaKeys || []).reduce((s, k) => s + (areaReadyCountMap.get(k) || 0), 0))
              : bundle.tasks.filter((t) => t.chapterKey === item.key && t.taskType === "story" && evaluator.taskDone(t)).length;

            const gtaStoryTotal = !evaluator.isOcarina
              ? bundle.tasks.filter((t) => t.chapterKey === item.key && t.taskType === "story").length
              : 0;

            return (
              <div key={item.key} className="space-y-1">
                <button
                  type="button"
                  disabled={!visible}
                  onClick={() => onSelectChapter(item.key)}
                  className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left text-xs transition ${
                    active
                      ? "font-semibold text-white"
                      : visible
                        ? "border-transparent text-slate-300 hover:bg-white/6 hover:text-white"
                        : "cursor-not-allowed border-transparent text-[var(--qg-muted)] opacity-45"
                  }`}
                  style={
                    active
                      ? {
                          backgroundColor: "color-mix(in srgb, var(--qg-primary) 16%, var(--qg-raised))",
                          borderColor: "color-mix(in srgb, var(--qg-primary) 52%, transparent)",
                        }
                      : undefined
                  }
                >
                  <span className="flex min-w-0 items-center gap-2">
                    <span
                      className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full font-mono text-[10px]"
                      style={
                        active
                          ? {
                              backgroundColor: "var(--qg-primary)",
                              color: "var(--qg-accent-fg)",
                            }
                          : itemPassed
                            ? {
                                backgroundColor: "color-mix(in srgb, var(--qg-secondary) 24%, transparent)",
                                color: "var(--qg-secondary)",
                              }
                            : {
                                backgroundColor: "var(--qg-raised)",
                                color: "var(--qg-muted)",
                              }
                      }
                    >
                      {itemPassed ? "✓" : idx + 1}
                    </span>
                    <span className="truncate">{visible ? item.title : "待解锁"}</span>
                  </span>
                  {visible && evaluator.isOcarina && readyCount > 0 && (
                    <span
                      className="rounded-full px-1.5 py-0.5 font-mono text-[10px]"
                      style={{
                        backgroundColor: "color-mix(in srgb, var(--qg-secondary) 20%, transparent)",
                        color: "var(--qg-secondary)",
                      }}
                    >
                      {readyCount}
                    </span>
                  )}
                  {!evaluator.isOcarina && gtaStoryTotal > 0 && (
                    <span className="font-mono text-[10px] text-[var(--qg-muted)]">
                      {readyCount}/{gtaStoryTotal}
                    </span>
                  )}
                </button>

                {active && currentStageRegions.length > 0 && (
                  <div
                    className="ml-5 space-y-1 border-l pl-2.5"
                    style={{ borderColor: "var(--qg-border)" }}
                  >
                    {currentStageRegions.map((area) => {
                      const cnt = areaReadyCountMap.get(area.key) || 0;
                      const isCurArea = area.key === activeRegionKey;
                      return (
                        <button
                          key={area.key}
                          type="button"
                          onClick={() => onSelectRegion(area.key)}
                          className={`flex w-full items-center justify-between rounded-xl px-2.5 py-1.5 text-left text-[11px] transition ${
                            isCurArea
                              ? "font-semibold"
                              : "text-[var(--qg-muted)] hover:bg-white/5 hover:text-slate-200"
                          }`}
                          style={
                            isCurArea
                              ? {
                                  backgroundColor: "color-mix(in srgb, var(--qg-primary) 14%, transparent)",
                                  color: "var(--qg-primary)",
                                }
                              : undefined
                          }
                        >
                          <span className="truncate">{area.title}</span>
                          {cnt > 0 && (
                            <span
                              className="rounded-full px-1.5 text-[10px]"
                              style={{
                                backgroundColor: "color-mix(in srgb, var(--qg-secondary) 18%, transparent)",
                                color: "var(--qg-secondary)",
                              }}
                            >
                              {cnt}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}

          {sideChapters.length > 0 && (
            <>
              <div className="px-2 pt-3 pb-1 text-[11px] font-semibold text-[var(--qg-muted)]">
                支线与回访
              </div>
              {sideChapters.map((item) => {
                const visible = evaluator.chapterVisible(item);
                const active = item.key === chapter.key;
                const cnt = (item.areaKeys || []).reduce(
                  (s, k) => s + (areaReadyCountMap.get(k) || 0),
                  0
                );
                return (
                  <button
                    key={item.key}
                    type="button"
                    disabled={!visible}
                    onClick={() => onSelectChapter(item.key)}
                    className={`flex w-full items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-left text-xs transition ${
                      active
                        ? "font-semibold text-white"
                        : visible
                          ? "border-transparent text-slate-300 hover:bg-white/6"
                          : "cursor-not-allowed border-transparent text-[var(--qg-muted)] opacity-45"
                    }`}
                    style={
                      active
                        ? {
                            backgroundColor: "color-mix(in srgb, var(--qg-primary) 16%, var(--qg-raised))",
                            borderColor: "color-mix(in srgb, var(--qg-primary) 52%, transparent)",
                          }
                        : undefined
                    }
                  >
                    <span className="truncate">{visible ? item.title : "支线待解锁"}</span>
                    {visible && cnt > 0 && (
                      <span
                        className="rounded-full px-1.5 py-0.5 font-mono text-[10px]"
                        style={{
                          backgroundColor: "color-mix(in srgb, var(--qg-secondary) 20%, transparent)",
                          color: "var(--qg-secondary)",
                        }}
                      >
                        {cnt}
                      </span>
                    )}
                  </button>
                );
              })}
            </>
          )}
        </nav>
      </aside>

      {/* 右侧核心内容区 */}
      <div className="space-y-5">
        {/* 章节头部卡片 */}
        <section className="glass-panel rounded-3xl p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-bold text-white">{chapter.title}</h2>
                {chapter.subtitle && (
                  <span className="rounded-full border border-white/15 bg-white/8 px-2.5 py-0.5 text-xs text-slate-200">
                    {chapter.subtitle}
                  </span>
                )}
                {passed && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-xs text-emerald-200">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    已推进
                  </span>
                )}
              </div>
              {chapter.summary && (
                <p className="text-sm leading-relaxed text-slate-300">{chapter.summary}</p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {chapter.checkpoint && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    onOpenDetail({
                      title: chapter.checkpoint!.title,
                      subtitle: `${chapter.title} · 推进前检查`,
                      text: chapter.checkpoint!.detail,
                      links: chapter.checkpoint!.sourceUrl
                        ? [{ label: "查看参考出处", url: chapter.checkpoint!.sourceUrl }]
                        : [],
                    })
                  }
                  className="gap-1.5 rounded-full bg-amber-500/20 text-amber-100 hover:bg-amber-500/30"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>推进前检查</span>
                </Button>
              )}
              {chapter.sourceUrl && (
                <Button
                  size="sm"
                  variant="ghost"
                  asChild
                  className="rounded-full border border-white/15 bg-white/5 text-xs text-slate-200"
                >
                  <a href={chapter.sourceUrl} target="_blank" rel="noopener noreferrer">
                    本章任务表 ↗
                  </a>
                </Button>
              )}
            </div>
          </div>
        </section>

        {/* 分游戏引擎渲染任务区 */}
        {evaluator.isOcarina ? (
          <>
            <section className="glass-panel space-y-4 rounded-3xl p-5 sm:p-6">
              {(
                [
                  ["story", "主线目标"],
                  ["recommended", "沿途支线与装备"],
                  ["collect", "沿途收集"],
                ] as const
              ).map(([type, label]) => {
                const group = chapterTasks.filter(
                  (t) =>
                    t.taskType === type &&
                    (!t.areaKey || !activeRegionKey || t.areaKey === activeRegionKey || !chapter.areaKeys?.includes(t.areaKey)) &&
                    evaluator.taskVisible(t)
                );
                if (group.length === 0) return null;
                return (
                  <div key={type} className="space-y-2.5">
                    <h3 className="text-sm font-semibold text-slate-200">{label}</h3>
                    <div className="space-y-2">{group.map(renderTaskCard)}</div>
                  </div>
                );
              })}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={chapter.kind !== "side" && mainIndex <= 0}
                  onClick={() => {
                    const prev =
                      chapter.kind === "side"
                        ? mainChapters[evaluator.storyProgressIndex()]
                        : mainChapters[mainIndex - 1];
                    if (prev) onSelectChapter(prev.key);
                  }}
                >
                  {chapter.kind === "side" ? "返回主线" : "上一阶段"}
                </Button>
                <div className="flex items-center gap-2">
                  {passed && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onUnpassStage(chapter.key)}
                      className="text-slate-300"
                    >
                      撤销推进
                    </Button>
                  )}
                  <Button
                    size="sm"
                    disabled={passed && (isLastMain || chapter.kind === "side")}
                    onClick={onAdvanceStage}
                  >
                    {chapter.kind === "side"
                      ? passed
                        ? "已完成回访"
                        : "完成回访并返回主线"
                      : passed
                        ? isLastMain
                          ? "路线已完成"
                          : "下一阶段"
                        : isLastMain
                          ? "完成路线"
                          : "完成阶段并继续"}
                  </Button>
                </div>
              </div>
            </section>

            {/* 时之笛关联地区收集面板 */}
            <section className="glass-panel space-y-4 rounded-3xl p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-bold text-white">
                    {activeArea ? `${activeArea.title} · 区域收集` : "区域收集"}
                  </h3>
                  {activeAreaStats && (
                    <p className="text-xs text-slate-300">
                      已收集 <strong className="text-white">{activeAreaStats.done.length}</strong> /{" "}
                      {activeAreaStats.total} 项（当前：{evaluator.form === "a" ? "成年时期" : "少年时期"}）
                    </p>
                  )}
                </div>
                <Button variant="ghost" size="sm" onClick={onOpenCollectionsTab} className="text-xs" style={{ color: "var(--qg-primary)" }}>
                  查看总收集进度 →
                </Button>
              </div>

              {activeAreaStats && activeAreaStats.total > 0 ? (
                <div className="space-y-3">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold" style={{ color: "var(--qg-secondary)" }}>
                      当前可收集 ({activeAreaStats.ready.length})
                    </p>
                    {activeAreaStats.ready.length > 0 ? (
                      activeAreaStats.ready.map(renderCollectibleRow)
                    ) : (
                      <p className="text-xs text-slate-400">当前条件和时期下暂无可收集项。</p>
                    )}
                  </div>

                  {activeAreaStats.done.length > 0 && (
                    <div className="rounded-2xl border border-white/10 bg-white/5 p-3">
                      <button
                        type="button"
                        onClick={() => setShowCompletedFold((v) => !v)}
                        className="flex w-full items-center justify-between text-xs font-medium text-slate-200"
                      >
                        <span>已收集项目 ({activeAreaStats.done.length})</span>
                        {showCompletedFold ? (
                          <ChevronDown className="h-4 w-4" />
                        ) : (
                          <ChevronRight className="h-4 w-4" />
                        )}
                      </button>
                      {showCompletedFold && (
                        <div className="mt-3 space-y-2">
                          {activeAreaStats.done.map(renderCollectibleRow)}
                        </div>
                      )}
                    </div>
                  )}

                  {activeAreaStats.locked > 0 && (
                    <div className="rounded-2xl border border-white/10 bg-black/20 p-3 text-xs text-slate-400">
                      待解锁 {activeAreaStats.locked} 项
                      {activeAreaStats.otherAge > 0 && (
                        <span className="ml-1.5" style={{ color: "var(--qg-primary)" }}>
                          （其中 {activeAreaStats.otherAge} 项可切换到
                          {evaluator.form === "c" ? "成年" : "少年"}时期收集）
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-400">该地区当前没有可显示收集条目。</p>
              )}
            </section>
          </>
        ) : (
          /* 标准 / GTA6 模式：章节主题 Tab（主线 / 支线 / 收集 / 易错过） */
          <section className="glass-panel space-y-4 rounded-3xl p-5 sm:p-6">
            <div className="flex flex-wrap gap-2 border-b border-white/10 pb-3">
              {(
                [
                  ["story", `主线 (${storyTasks.length})`],
                  ["side", `支线 (${sideTasks.length})`],
                  ["point", `本章收集 (${chapterPoints.length})`],
                  [
                    "limited",
                    `易错过 (${
                      sideTasks.filter((t) => t.isMissable).length +
                      chapterPoints.filter((p) => p.isMissable).length +
                      chapterLimitedEggs.length
                    })`,
                  ],
                ] as const
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setGtaTopic(tabKey)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
                    gtaTopic === tabKey
                      ? "shadow-sm"
                      : "bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
                  style={
                    gtaTopic === tabKey
                      ? {
                          backgroundColor: "var(--qg-primary)",
                          color: "var(--qg-accent-fg)",
                        }
                      : undefined
                  }
                >
                  {label}
                </button>
              ))}
            </div>

            {gtaTopic === "story" && (
              <div className="space-y-3">
                {storySegments.length > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      {storySegments.map((seg, idx) => {
                        const start = idx * STORY_SEGMENT_SIZE + 1;
                        return (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => setStorySegment(idx)}
                            className={`rounded-full border px-2.5 py-1 text-xs transition ${
                              safeSegmentIdx === idx
                                ? "font-medium"
                                : "border-transparent bg-white/5 text-[var(--qg-muted)] hover:bg-white/10"
                            }`}
                            style={
                              safeSegmentIdx === idx
                                ? {
                                    backgroundColor: "color-mix(in srgb, var(--qg-secondary) 20%, transparent)",
                                    borderColor: "color-mix(in srgb, var(--qg-secondary) 48%, transparent)",
                                    color: "var(--qg-secondary)",
                                  }
                                : undefined
                            }
                          >
                            第 {start}-{start + seg.length - 1} 项
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                <div className="space-y-2">
                  {(storySegments[safeSegmentIdx] || []).map(renderTaskCard)}
                </div>
              </div>
            )}

            {gtaTopic === "side" && (
              <div className="space-y-2">
                {sideTasks.length > 0 ? (
                  sideTasks.map(renderTaskCard)
                ) : (
                  <p className="text-sm text-slate-400">本章暂无已收录支线任务。</p>
                )}
              </div>
            )}

            {gtaTopic === "point" && (
              <div className="space-y-2">
                {chapterPoints.length > 0 ? (
                  chapterPoints.map(renderCollectibleRow)
                ) : (
                  <p className="text-sm text-slate-400">
                    本章没有符合当前显示设置的收集记录，可在收集页调整显示类别。
                  </p>
                )}
              </div>
            )}

            {gtaTopic === "limited" && (
              <div className="space-y-4">
                {chapterLimitedEggs.length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-amber-200">限时彩蛋与隐藏奖励</h4>
                    {chapterLimitedEggs.map((egg) => {
                      const pKey = egg.progressKey || egg.key;
                      const done =
                        progress.checkedEggs[pKey] === true ||
                        progress.checkedCollectibles[pKey] === true;
                      return (
                        <div key={egg.key} className="glass-card rounded-2xl p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <label className="flex cursor-pointer items-start gap-2.5">
                              <Checkbox
                                checked={done}
                                onCheckedChange={(v) => onToggleEgg(pKey, Boolean(v))}
                                className="mt-0.5"
                              />
                              <div>
                                <div className="text-sm font-semibold text-white">{egg.title}</div>
                                <div className="text-xs text-slate-300">奖励：{egg.reward}</div>
                                <div className="text-xs text-amber-200/90">截止：{egg.deadline}</div>
                              </div>
                            </label>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                onOpenDetail({
                                  title: egg.title,
                                  subtitle: egg.region,
                                  fields: [
                                    { label: "触发与解法", value: egg.trigger || "" },
                                    { label: "奖励", value: egg.reward || "" },
                                    { label: "获取时机", value: egg.deadline || "" },
                                  ],
                                  links: egg.sources || [],
                                })
                              }
                              className="h-7 rounded-full border border-white/10 bg-white/5 px-2.5 text-xs"
                            >
                              触发步骤
                            </Button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {sideTasks.filter((t) => t.isMissable).length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-amber-200">易错过支线</h4>
                    {sideTasks.filter((t) => t.isMissable).map(renderTaskCard)}
                  </div>
                )}

                {chapterPoints.filter((p) => p.isMissable).length > 0 && (
                  <div className="space-y-2">
                    <h4 className="text-xs font-semibold text-amber-200">易错过收集</h4>
                    {chapterPoints.filter((p) => p.isMissable).map(renderCollectibleRow)}
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* 章节个人笔记（需管理员在全局设置开启后才展示） */}
        {Boolean(siteConfig.allowUserCustomInput) && (
          <section className="glass-panel relative overflow-hidden rounded-3xl p-5 sm:p-6">
            <div className="mb-2 flex items-center justify-between">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <Sparkles className="h-4 w-4" style={{ color: "var(--qg-primary)" }} />
                <span>{chapter.title} · 个人笔记</span>
              </h3>
              {user && <span className="text-[11px] text-slate-400">自动防抖同步至云端</span>}
            </div>

            {user ? (
              <Textarea
                value={notes[chapter.key] || ""}
                onChange={(e) => onNoteChange(chapter.key, e.target.value)}
                placeholder="记下想回访的位置、手动存档槽位或探索线索..."
                rows={3}
                className="glass-input resize-y text-sm"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-2.5 rounded-2xl border border-dashed border-white/15 bg-black/25 px-4 py-6 text-center">
                <Lock className="h-5 w-5 text-slate-400" />
                <p className="text-xs text-slate-300">
                  章节个人笔记需登录后保存并跨设备同步
                </p>
                <Button size="sm" variant="secondary" onClick={() => openAuthDialog("login")}>
                  登录以记录笔记
                </Button>
              </div>
            )}
          </section>
        )}
      </div>
    </div>
  );
}
