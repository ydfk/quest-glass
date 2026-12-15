import { useMemo, useState } from "react";
import { Award, Search, Sparkles } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import type { GameBundle } from "@/types/game";
import type { GameProgressState } from "@/features/progress/types";
import type { GuideDetailData } from "./detail-drawer";

interface EggsViewProps {
  bundle: GameBundle;
  progress: GameProgressState;
  onToggleEgg: (progressKey: string, checked: boolean) => void;
  onOpenDetail: (detail: GuideDetailData) => void;
}

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  limited: { label: "会错过", cls: "bg-amber-500/20 text-amber-200" },
  revisit: { label: "通关后可做", cls: "bg-emerald-500/20 text-emerald-200" },
  unknown: { label: "截止未证实", cls: "bg-slate-500/30 text-slate-200" },
};

export function EggsView({ bundle, progress, onToggleEgg, onOpenDetail }: EggsViewProps) {
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bundle.eggs.filter((egg) => {
      if (statusFilter !== "all" && egg.status !== statusFilter) return false;
      if (q) {
        const hay = `${egg.title} ${egg.region || ""} ${egg.reward || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bundle.eggs, query, statusFilter]);

  const doneCount = bundle.eggs.filter((egg) => {
    const k = egg.progressKey || egg.key;
    return progress.checkedEggs[k] === true || progress.checkedCollectibles[k] === true;
  }).length;

  return (
    <div className="glass-panel space-y-5 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Sparkles className="h-4 w-4 text-amber-300" />
            彩蛋任务与隐藏奖励
          </h2>
          <p className="text-xs text-slate-400">
            先查看奖励与截止时间节点，触发步骤可按需点开防止剧透
          </p>
        </div>
        <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs text-slate-200">
          {doneCount} / {bundle.eggs.length} 已完成
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索彩蛋名称、地区或奖励..."
            className="glass-input pl-9"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="glass-input h-9 rounded-xl px-3 text-xs"
        >
          <option value="all">全部获取时机</option>
          <option value="limited">会错过</option>
          <option value="revisit">通关后可做</option>
          <option value="unknown">截止未证实</option>
        </select>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        {filtered.map((egg) => {
          const pKey = egg.progressKey || egg.key;
          const done =
            progress.checkedEggs[pKey] === true || progress.checkedCollectibles[pKey] === true;
          const badge = STATUS_BADGE[egg.status || "unknown"] || STATUS_BADGE.unknown;
          const relatedTrophies = (egg.trophyKeys || [])
            .map((tk) => bundle.trophies.find((t) => t.key === tk))
            .filter(Boolean);

          return (
            <div key={egg.key} className="glass-card flex flex-col justify-between gap-3 rounded-2xl p-4">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-white">{egg.title}</h3>
                    <p className="text-xs text-slate-400">
                      {egg.region} · {egg.introduction}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>

                <div className="space-y-1 rounded-xl bg-black/25 p-3 text-xs">
                  <div>
                    <span className="font-semibold text-slate-400">奖励：</span>
                    <span className="text-slate-100">{egg.reward}</span>
                  </div>
                  <div>
                    <span className="font-semibold text-slate-400">获取时机：</span>
                    <span className="text-amber-200/90">{egg.deadline}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                  <Checkbox checked={done} onCheckedChange={(v) => onToggleEgg(pKey, Boolean(v))} />
                  <span>已完成</span>
                </label>

                <div className="flex flex-wrap items-center gap-1.5">
                  {relatedTrophies.map((t) => (
                    <Button
                      key={t!.key}
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        onOpenDetail({
                          title: t!.title,
                          subtitle: t!.groupLabel || "关联奖杯",
                          text: t!.hint,
                        })
                      }
                      className="h-7 gap-1 rounded-full bg-fuchsia-500/15 px-2.5 text-[11px] text-fuchsia-200"
                    >
                      <Award className="h-3 w-3" />
                      <span>{t!.title}</span>
                    </Button>
                  ))}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      onOpenDetail({
                        title: egg.title,
                        subtitle: `${egg.region || ""} · ${badge.label}`,
                        fields: [
                          { label: "触发与解法", value: egg.trigger || "" },
                          { label: "奖励", value: egg.reward || "" },
                          { label: "获取时机", value: egg.deadline || "" },
                        ],
                        links: egg.sources || [],
                        check: {
                          checked: done,
                          label: "已完成此彩蛋",
                          onToggle: (v) => onToggleEgg(pKey, v),
                        },
                      })
                    }
                    className="h-7 rounded-full text-xs"
                  >
                    查看触发步骤
                  </Button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
