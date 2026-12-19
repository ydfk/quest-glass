import { useState } from "react";
import { Eye, Wrench } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import type { GameBundle } from "@/types/game";
import type { GameProgressState } from "@/features/progress/types";
import type { createRuleEvaluator } from "@/features/rule-engine/evaluate";
import { matchesQuery } from "@/features/rule-engine/guide-search";
import { GuideSearch } from "./guide-search";

interface GearViewProps {
  bundle: GameBundle;
  progress: GameProgressState;
  evaluator: ReturnType<typeof createRuleEvaluator>;
  onToggleCapability: (key: string, checked: boolean) => void;
  onRevealCapability: (key: string) => void;
}

export function GearView({
  bundle,
  progress,
  evaluator,
  onToggleCapability,
  onRevealCapability,
}: GearViewProps) {
  const [query, setQuery] = useState("");
  const unlockedCaps = bundle.capabilities.filter((item) => {
    const owned = evaluator.known(item.key);
    if (!owned && !evaluator.chapterReached(item.firstChapterKey)) return false;
    const revealed = owned || progress.revealedCapabilities[item.key];
    return matchesQuery(query, revealed ? item.name : "待登记条件");
  });

  const milestones = bundle.game.ruleMeta?.milestones || [];
  const skullCount = evaluator.collectedCount("skulls");

  const isMilestoneClaimed = (checkKey: string): boolean => {
    if (!checkKey) return false;
    if (checkKey.startsWith("task:")) {
      const tKey = checkKey.slice(5);
      const task = bundle.tasks.find((t) => t.key === tKey);
      return task ? evaluator.taskDone(task) : false;
    }
    return evaluator.known(checkKey);
  };

  return (
    <div className="space-y-5">
      <section className="glass-panel space-y-4 rounded-3xl p-5 sm:p-6">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-white">
            <Wrench className="h-4 w-4 text-emerald-300" />
            道具与解锁条件登记
          </h2>
          <p className="text-xs text-slate-400">
            勾选已取得的道具或关键乐曲后，各地区的可收集清单与可推进支线会实时更新。未揭示条目可手动查看名称。
          </p>
        </div>

        <GuideSearch query={query} onChange={setQuery} placeholder="搜索已揭示的道具或条件" />
        {!unlockedCaps.length && <p className="text-sm text-slate-400">没有匹配的道具或条件。</p>}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {unlockedCaps.map((item) => {
            const owned = evaluator.known(item.key);
            const implied = evaluator.gearImplied(item.key);
            const revealed = owned || progress.revealedCapabilities[item.key] === true;
            return (
              <div
                key={item.key}
                className="glass-card flex items-center justify-between gap-2 rounded-2xl px-3.5 py-2.5"
              >
                <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5">
                  <Checkbox
                    checked={owned}
                    disabled={implied || !revealed}
                    onCheckedChange={(v) => onToggleCapability(item.key, Boolean(v))}
                  />
                  <span className={`truncate text-xs font-medium ${revealed ? "text-white" : "text-slate-400"}`}>
                    {revealed ? item.name : "待登记条件"}
                  </span>
                </label>

                {implied ? (
                  <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 text-[10px] text-emerald-300">
                    进度同步
                  </span>
                ) : !revealed ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => onRevealCapability(item.key)}
                    className="h-6 gap-1 rounded-full bg-white/8 px-2 text-[11px] text-sky-300"
                  >
                    <Eye className="h-3 w-3" />
                    查看名称
                  </Button>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {milestones.length > 0 && (
        <section className="glass-panel space-y-3 rounded-3xl p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">黄金骷髅蜘蛛里程碑奖励</h3>
            <span className="font-mono text-xs text-emerald-300">已收集 {skullCount} / 100</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2 pr-4 font-medium">徽章数</th>
                  <th className="py-2 pr-4 font-medium">奖励内容</th>
                  <th className="py-2 font-medium">领取状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {milestones.map((m) => {
                  const claimed = isMilestoneClaimed(m.checkKey);
                  const unlocked = skullCount >= m.count;
                  return (
                    <tr key={m.count}>
                      <td className="py-2.5 pr-4 font-mono text-white">{m.count}</td>
                      <td className="py-2.5 pr-4 text-slate-200">
                        {unlocked || claimed ? m.title : "未解锁"}
                      </td>
                      <td className="py-2.5">
                        {claimed ? (
                          <span className="text-emerald-300">已领取</span>
                        ) : unlocked ? (
                          <span className="text-amber-300">可前往蜘蛛屋领取</span>
                        ) : (
                          <span className="text-slate-500">未达标</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
