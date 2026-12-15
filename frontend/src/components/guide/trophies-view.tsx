import { useMemo, useState } from "react";
import { Award, ChevronDown, ChevronRight, EyeOff, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import type { GameBundle } from "@/types/game";
import type { GameProgressState } from "@/features/progress/types";
import type { GuideDetailData } from "./detail-drawer";

interface TrophiesViewProps {
  bundle: GameBundle;
  progress: GameProgressState;
  onToggleTrophy: (trophyKey: string, checked: boolean) => void;
  onToggleShowHidden: (show: boolean) => void;
  onOpenDetail: (detail: GuideDetailData) => void;
}

export function TrophiesView({
  bundle,
  progress,
  onToggleTrophy,
  onToggleShowHidden,
  onOpenDetail,
}: TrophiesViewProps) {
  const [query, setQuery] = useState("");
  const [groupKey, setGroupKey] = useState("all");
  const [roadmapOpen, setRoadmapOpen] = useState(true);

  const showHidden = progress.preferences.showHiddenTrophies === true;
  const roadmapGuide = bundle.guides.find((g) => g.section === "roadmap");

  const groups = useMemo(() => {
    const map = new Map<string, string>();
    for (const t of bundle.trophies) {
      if (t.groupKey) {
        map.set(t.groupKey, t.groupLabel || t.groupKey);
      }
    }
    return [...map.entries()];
  }, [bundle.trophies]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bundle.trophies.filter((t) => {
      if (!showHidden && t.isHidden) return false;
      if (groupKey !== "all" && t.groupKey !== groupKey) return false;
      if (q && !`${t.title} ${t.hint || ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [bundle.trophies, showHidden, groupKey, query]);

  const doneCount = bundle.trophies.filter((t) => progress.checkedTrophies[t.key] === true).length;

  return (
    <div className="space-y-5">
      {roadmapGuide && (
        <section className="glass-panel rounded-3xl p-5 sm:p-6">
          <button
            type="button"
            onClick={() => setRoadmapOpen((v) => !v)}
            className="flex w-full items-center justify-between text-left"
          >
            <span className="flex items-center gap-2 text-base font-bold text-white">
              <Award className="h-4 w-4 text-fuchsia-300" />
              {roadmapGuide.title}
            </span>
            {roadmapOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </button>
          {roadmapOpen && (
            <div className="mt-3 space-y-2 text-sm leading-relaxed text-slate-300 whitespace-pre-line">
              {roadmapGuide.content}
            </div>
          )}
        </section>
      )}

      <section className="glass-panel space-y-4 rounded-3xl p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-white">奖杯 / 成就清单</h2>
            <p className="text-xs text-slate-400">
              已解锁 <strong className="text-white">{doneCount}</strong> / {bundle.trophies.length} 项
            </p>
          </div>
          <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs text-slate-200">
            当前筛选 {filtered.length} 项
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="搜索奖杯名称或达成条件..."
              className="glass-input pl-9"
            />
          </div>

          <select
            value={groupKey}
            onChange={(e) => setGroupKey(e.target.value)}
            className="glass-input h-9 rounded-xl px-3 text-xs"
          >
            <option value="all">全部分组</option>
            {groups.map(([k, label]) => (
              <option key={k} value={k}>
                {label}
              </option>
            ))}
          </select>

          <label className="glass-subtle flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs text-slate-200">
            <Checkbox checked={showHidden} onCheckedChange={(v) => onToggleShowHidden(Boolean(v))} />
            <EyeOff className="h-3.5 w-3.5 text-slate-400" />
            <span>显示隐藏奖杯</span>
          </label>
        </div>

        <div className="space-y-2">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-sm text-slate-400">
              没有匹配的奖杯，可调整分组或开启「显示隐藏奖杯」
            </div>
          ) : (
            filtered.map((trophy) => {
              const done = progress.checkedTrophies[trophy.key] === true;
              return (
                <div key={trophy.key} className="glass-card flex items-start justify-between gap-3 rounded-2xl p-3.5">
                  <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                    <Checkbox
                      checked={done}
                      onCheckedChange={(v) => onToggleTrophy(trophy.key, Boolean(v))}
                      className="mt-0.5"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-slate-400">
                          #{trophy.number || "-"}
                        </span>
                        <span className={`text-sm font-medium ${done ? "line-through text-slate-400" : "text-white"}`}>
                          {trophy.title}
                        </span>
                        {trophy.groupLabel && (
                          <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
                            {trophy.groupLabel}
                          </span>
                        )}
                        {trophy.isHidden && (
                          <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[10px] text-fuchsia-200">
                            隐藏
                          </span>
                        )}
                      </div>
                      {trophy.hint && <p className="text-xs text-slate-300">{trophy.hint}</p>}
                    </div>
                  </label>

                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() =>
                      onOpenDetail({
                        title: trophy.title,
                        subtitle: trophy.groupLabel || "奖杯方案",
                        text: trophy.hint,
                        check: {
                          checked: done,
                          label: "已获得此奖杯",
                          onToggle: (v) => onToggleTrophy(trophy.key, v),
                        },
                        links: trophy.sourceUrl ? [{ label: "参考攻略", url: trophy.sourceUrl }] : [],
                      })
                    }
                    className="h-7 shrink-0 rounded-full border border-white/10 bg-white/5 px-2.5 text-[11px]"
                  >
                    详情
                  </Button>
                </div>
              );
            })
          )}
        </div>
      </section>
    </div>
  );
}
