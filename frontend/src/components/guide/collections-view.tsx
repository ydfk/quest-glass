import { useMemo, useState } from "react";
import { Check, ExternalLink, EyeOff, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import type { CollectibleItem, GameBundle } from "@/types/game";
import type { GameProgressState } from "@/features/progress/types";
import type { createRuleEvaluator } from "@/features/rule-engine/evaluate";
import {
  getCollectibleTypeMeta,
  type SpoilerContext,
} from "@/features/rule-engine/spoiler";
import { matchesPoint, matchesQuery } from "@/features/rule-engine/guide-search";
import { getLinkedImpact } from "@/features/rule-engine/linked-impact";
import { GuideSearch } from "./guide-search";
import { ImpactBadges } from "./impact-badges";

interface CollectionsViewProps {
  bundle: GameBundle;
  progress: GameProgressState;
  evaluator: ReturnType<typeof createRuleEvaluator>;
  spoilerCtx: SpoilerContext;
  onToggleSpoilerFree: (enabled: boolean) => void;
  onToggleCollectible: (entry: CollectibleItem, checked: boolean) => void;
  onUpdateManualCount: (goalKey: string, value: number) => void;
  onUpdateVisibleCategories: (categories: string[]) => void;
  onJumpToArea: (areaKey: string) => void;
}

export function CollectionsView(props: CollectionsViewProps) {
  const [manual, setManual] = useState(false);
  const manualGoals = props.bundle.categories.filter((c) => c.mode === "manual_counter");

  if (!manualGoals.length) return <CollectionPoints {...props} />;

  return (
    <div className="space-y-4">
      <div className="glass-subtle inline-flex rounded-2xl p-1" role="group" aria-label="收集视图">
        {["收集点位", "100% 手动计数"].map((label, index) => (
          <button
            key={label}
            type="button"
            aria-pressed={manual === (index === 1)}
            onClick={() => setManual(index === 1)}
            className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-300 hover:text-white aria-pressed:bg-[var(--qg-primary)] aria-pressed:text-[var(--qg-accent-fg)]"
          >
            {label}
          </button>
        ))}
      </div>
      {manual ? (
        <ManualCounters {...props} manualGoals={manualGoals} />
      ) : (
        <CollectionPoints {...props} />
      )}
    </div>
  );
}

function ManualCounters({
  bundle,
  progress,
  manualGoals,
  onUpdateManualCount,
}: Pick<CollectionsViewProps, "bundle" | "progress" | "onUpdateManualCount"> & {
  manualGoals: GameBundle["categories"];
}) {
  const [query, setQuery] = useState("");
  const goals = manualGoals.filter((goal) => matchesQuery(query, goal.title));
  return (
    <section className="glass-panel space-y-3 rounded-3xl p-5 sm:p-6">
      <div>
        <h3 className="text-base font-bold text-white">游戏 100% 完成度手动计数</h3>
        <p className="text-xs text-slate-400">对照游戏内统计面板填写当前完成数量（展示 100% 所需目标 / 全收集上限）</p>
      </div>
      <GuideSearch query={query} onChange={setQuery} placeholder="搜索计数目标" />
      {!goals.length && <p className="text-sm text-slate-400">没有匹配的计数目标。</p>}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {goals.map((goal) => {
          const rawKey = goal.key.startsWith("goal:") ? goal.key.slice(5) : goal.key;
          const val = progress.manualCounts[rawKey] ?? 0;
          const autoLinked = Object.values(bundle.game.ruleMeta?.categoryGoalLinks || {}).some(
            (link) => link.categoryKey === goal.key
          );
          return (
            <div key={goal.key} className="glass-card flex items-center justify-between gap-3 rounded-2xl p-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-white">
                  <span>{goal.title}</span>
                  {autoLinked && (
                    <span className="shrink-0 rounded-full bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                      勾选点位自动计数
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-400">
                  100% 所需 {goal.targetCount} / 总计 {goal.maxCount}
                </div>
              </div>
              <Input
                aria-label={goal.title}
                type="number"
                min={0}
                max={goal.maxCount || 9999}
                value={val}
                onChange={(e) => {
                  const num = Math.min(
                    goal.maxCount || 9999,
                    Math.max(0, Math.trunc(Number(e.target.value) || 0))
                  );
                  onUpdateManualCount(rawKey, num);
                }}
                className="glass-input h-9 w-20 shrink-0 text-right font-mono text-sm"
              />
            </div>
          );
        })}
      </div>
    </section>
  );
}

function CollectionPoints({
  bundle,
  evaluator,
  spoilerCtx,
  onToggleSpoilerFree,
  onToggleCollectible,
  onUpdateVisibleCategories,
  onJumpToArea,
}: CollectionsViewProps) {
  const [query, setQuery] = useState("");
  const [selectedArea, setSelectedArea] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [showPrefs, setShowPrefs] = useState(false);

  const pointCategories = useMemo(
    () => bundle.categories.filter((c) => c.mode !== "manual_counter"),
    [bundle.categories]
  );

  const visiblePointCategories = useMemo(
    () => pointCategories.filter((c) => evaluator.categoryVisible(c.key)),
    [pointCategories, evaluator]
  );

  const selectedCategory = visiblePointCategories.some((c) => c.key === categoryFilter)
    ? categoryFilter
    : "all";
  const showPoints = Boolean(query.trim()) || selectedArea !== "all" || selectedCategory !== "all";

  const overallStats = useMemo(() => {
    let done = 0;
    let total = 0;
    for (const cat of visiblePointCategories) {
      done += evaluator.collectedCount(cat.key);
      total += evaluator.getCategoryTotal(cat);
    }
    return { done, total };
  }, [visiblePointCategories, evaluator]);

  const selectableAreas = useMemo(
    () => bundle.areas.filter((area) => !spoilerCtx.enabled || evaluator.areaVisible(area)),
    [bundle.areas, evaluator, spoilerCtx.enabled]
  );

  const { filteredPoints, spoilerHiddenCount } = useMemo(() => {
    let hidden = 0;
    const areaKeys = new Set(selectableAreas.map((area) => area.key));
    const list = bundle.collectibles.filter((c) => {
      if (!evaluator.categoryVisible(c.categoryKey)) return false;
      if (evaluator.isOcarina && spoilerCtx.enabled && c.areaKey && !areaKeys.has(c.areaKey)) return false;
      if (spoilerCtx.isChapterSpoilerLocked(c.chapterKey)) {
        hidden++;
        return false;
      }
      if (selectedArea !== "all" && c.areaKey !== selectedArea) return false;
      if (selectedCategory !== "all" && c.categoryKey !== selectedCategory) return false;
      return matchesPoint(bundle, c, query);
    });
    return { filteredPoints: list, spoilerHiddenCount: hidden };
  }, [bundle, evaluator, spoilerCtx, selectedArea, selectedCategory, selectableAreas, query]);

  const areaSummaries = useMemo(() => {
    const visibleAreas: Array<{
      area: (typeof bundle.areas)[number];
      done: number;
      total: number;
      ready: number;
      revisit: boolean;
    }> = [];
    let lockedCount = 0;

    for (const area of bundle.areas) {
      const stats = evaluator.areaProgress(area);
      if (!stats.total) continue;
      if (!evaluator.areaVisible(area)) {
        lockedCount++;
        continue;
      }
      visibleAreas.push({
        area,
        done: stats.done.length,
        total: stats.total,
        ready: stats.ready.length,
        revisit: evaluator.isAreaVisited(area) && stats.ready.length > 0,
      });
    }
    if (evaluator.isOcarina) {
      visibleAreas.sort((a, b) => Number(b.revisit) - Number(a.revisit));
    }
    return { visibleAreas, lockedCount };
  }, [bundle.areas, evaluator]);

  const mapUrl = bundle.game.themeConfig?.interactiveMapUrl;
  const pct = overallStats.total > 0 ? Math.round((overallStats.done / overallStats.total) * 100) : 0;

  return (
    <div className="space-y-5">
      {/* 总收集进度汇总 */}
      <section className="glass-panel space-y-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-white">总收集与地区进度</h2>
            <p className="text-xs text-slate-300">
              已收集 <strong className="text-white">{overallStats.done}</strong> / {overallStats.total}{" "}
              项（{pct}%）
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {!evaluator.isOcarina && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setShowPrefs((v) => !v)}
                className="gap-1.5 rounded-full text-xs"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>管理显示类别</span>
              </Button>
            )}
            {mapUrl && (
              <Button size="sm" variant="ghost" asChild className="rounded-full border border-white/15 bg-white/8 text-xs text-sky-300">
                <a href={mapUrl} target="_blank" rel="noopener noreferrer">
                  互动地图 <ExternalLink className="ml-1 h-3 w-3" />
                </a>
              </Button>
            )}
          </div>
        </div>

        <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${pct}%`,
              background: "linear-gradient(90deg, var(--qg-primary), var(--qg-secondary))",
            }}
          />
        </div>

        {showPrefs && !evaluator.isOcarina && (
          <div className="rounded-2xl border border-white/15 bg-black/25 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-200">选择要显示并计入统计的类别</span>
              <button
                type="button"
                onClick={() =>
                  onUpdateVisibleCategories(
                    pointCategories.filter((c) => c.defaultVisible !== false).map((c) => c.key)
                  )
                }
                className="text-xs text-sky-300 hover:underline"
              >
                恢复默认
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              {pointCategories.map((cat) => {
                const checked = evaluator.categoryVisible(cat.key);
                return (
                  <label key={cat.key} className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-200">
                    <Checkbox
                      checked={checked}
                      onCheckedChange={(v) => {
                        const current = new Set(visiblePointCategories.map((c) => c.key));
                        if (v) current.add(cat.key);
                        else {
                          current.delete(cat.key);
                          if (cat.key === selectedCategory) setCategoryFilter("all");
                        }
                        onUpdateVisibleCategories([...current]);
                      }}
                    />
                    <span>{cat.title}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        {/* 类别汇总徽章条（点击可直接按类别筛选下方点位） */}
        <div className="grid grid-cols-2 gap-2.5 lg:grid-cols-4">
          {visiblePointCategories.map((cat) => {
            const done = evaluator.collectedCount(cat.key);
            const total = evaluator.getCategoryTotal(cat);
            const active = selectedCategory === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                aria-pressed={active}
                onClick={() => setCategoryFilter(active ? "all" : cat.key)}
                className={`flex flex-col items-start justify-between gap-1 rounded-2xl border px-3 py-2.5 text-left text-xs transition sm:flex-row sm:items-center ${
                  active
                    ? "border-transparent bg-[var(--qg-primary)] font-bold text-[var(--qg-accent-fg)]"
                    : "glass-subtle text-slate-200 hover:brightness-125"
                }`}
              >
                <span className="flex items-center gap-1.5">
                  {active && <Check className="size-4" />}
                  {cat.title}
                </span>
                <span className="font-mono font-semibold">
                  {done} / {total}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* 地区进度与可收集点筛选 */}
      <section className="glass-panel space-y-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-bold text-white">按地区与类别检索点位</h3>
          <div className="flex min-w-0 flex-wrap gap-2">
            <select
              aria-label="筛选地区"
              value={selectedArea}
              onChange={(e) => setSelectedArea(e.target.value)}
              className="glass-input h-9 max-w-full rounded-xl px-3 text-xs"
            >
              <option value="all">全部地区</option>
              {selectableAreas.map((a) => (
                <option key={a.key} value={a.key}>
                  {a.title}
                </option>
              ))}
            </select>
            <select
              aria-label="筛选类别"
              value={selectedCategory}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className={`h-9 max-w-full rounded-xl px-3 text-xs ${
                selectedCategory === "all"
                  ? "glass-input"
                  : "bg-[var(--qg-primary)] font-semibold text-[var(--qg-accent-fg)]"
              }`}
            >
              <option value="all">全部类别</option>
              {visiblePointCategories.map((c) => (
                <option key={c.key} value={c.key}>
                  {c.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <GuideSearch query={query} onChange={setQuery} placeholder="搜索点位、地区、类别、章节或位置提示" />
        {showPoints && (
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span role="status">找到 {filteredPoints.length} 个点位</span>
            <button
              type="button"
              className="text-[var(--qg-primary)] hover:underline"
              onClick={() => {
                setQuery("");
                setSelectedArea("all");
                setCategoryFilter("all");
              }}
            >
              清除筛选
            </button>
          </div>
        )}

        {/* 地区总览速查 */}
        {!showPoints && (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
            {areaSummaries.visibleAreas.map(({ area, done, total, ready, revisit }) => (
              <button
                key={area.key}
                type="button"
                onClick={() => (evaluator.isOcarina ? onJumpToArea(area.key) : setSelectedArea(area.key))}
                className="glass-card flex items-center justify-between rounded-2xl px-3.5 py-2.5 text-left text-xs transition hover:border-white/25"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 font-medium text-white">
                    <span className="truncate">{area.title}</span>
                    {revisit && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-200">
                        可回访
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-400">当前可收集 {ready} 项</div>
                </div>
                <span className="font-mono text-slate-200">
                  {done}/{total}
                </span>
              </button>
            ))}
          </div>
        )}

        {spoilerHiddenCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-100">
            <span className="flex items-center gap-1.5">
              <EyeOff className="h-3.5 w-3.5 text-emerald-300" />
              防剧透模式已隐藏后续未到达章节的 {spoilerHiddenCount} 项收集点位
            </span>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onToggleSpoilerFree(false)}
              className="h-7 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2.5 text-[11px] text-emerald-100 hover:bg-emerald-500/25"
            >
              关闭防剧透查看全部
            </Button>
          </div>
        )}

        {/* 具体点位清单 */}
        {showPoints && (
          <div className="space-y-2">
            {filteredPoints.length === 0 ? (
              <p className="text-sm text-slate-400">当前筛选条件下暂无已收录点位。</p>
            ) : (
              filteredPoints.map((entry) => {
                const done = evaluator.collectionDone(entry);
                const area = bundle.areas.find((a) => a.key === entry.areaKey);
                const chapter = bundle.chapters.find((c) => c.key === entry.chapterKey);
                const cat = bundle.categories.find((c) => c.key === entry.categoryKey);
                const typeMeta = getCollectibleTypeMeta(bundle, entry);
                return (
                  <div key={entry.key} className="glass-card flex items-start justify-between gap-3 rounded-2xl p-3.5">
                    <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-2.5">
                      <Checkbox
                        checked={done}
                        onCheckedChange={(v) => onToggleCollectible(entry, Boolean(v))}
                        className="mt-0.5"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${typeMeta.badgeClass}`}
                          >
                            {typeMeta.label}
                          </span>
                          <span className={`text-sm font-medium ${done ? "line-through text-slate-400" : "text-white"}`}>
                            {entry.title || cat?.title || entry.key}
                          </span>
                          <ImpactBadges impact={getLinkedImpact(bundle, entry.key)} />
                          {chapter && (
                            <span className="rounded bg-white/8 px-1.5 py-0.5 text-[10px] text-sky-200">
                              {chapter.title}
                            </span>
                          )}
                          {area && (
                            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
                              {area.title}
                            </span>
                          )}
                          {entry.isMissable && (
                            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200">
                              易错过
                            </span>
                          )}
                        </div>
                        {entry.englishTitle && (
                          <p className="text-[11px] text-slate-400">{entry.englishTitle}</p>
                        )}
                        {entry.hint && <p className="text-xs leading-relaxed text-slate-300">{entry.hint}</p>}
                      </div>
                    </label>
                  </div>
                );
              })
            )}
          </div>
        )}

        {areaSummaries.lockedCount > 0 && (
          <p className="text-xs text-slate-400">另有 {areaSummaries.lockedCount} 个区域将在主线推进后解锁显示。</p>
        )}
      </section>
    </div>
  );
}
