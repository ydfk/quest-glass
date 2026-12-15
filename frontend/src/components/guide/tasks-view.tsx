import { useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import type { GameBundle, TaskItem } from "@/types/game";
import type { createRuleEvaluator } from "@/features/rule-engine/evaluate";
import type { GuideDetailData } from "./detail-drawer";

interface TasksViewProps {
  bundle: GameBundle;
  evaluator: ReturnType<typeof createRuleEvaluator>;
  onToggleTask: (task: TaskItem, checked: boolean) => void;
  onJumpToChapter: (chapterKey: string) => void;
  onOpenDetail: (detail: GuideDetailData) => void;
}

const TYPE_LABEL: Record<string, string> = {
  story: "主线",
  side: "支线",
  recommended: "推荐",
  collect: "收集",
};

export function TasksView({
  bundle,
  evaluator,
  onToggleTask,
  onJumpToChapter,
  onOpenDetail,
}: TasksViewProps) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [hideDone, setHideDone] = useState(false);

  const chapterMap = useMemo(
    () => new Map(bundle.chapters.map((c) => [c.key, c])),
    [bundle.chapters]
  );

  const visibleTasks = useMemo(() => {
    const q = query.trim().toLowerCase();
    return bundle.tasks.filter((task) => {
      const ch = chapterMap.get(task.chapterKey);
      if (ch && !evaluator.chapterVisible(ch)) return false;
      if (!evaluator.taskVisible(task)) return false;
      if (kind === "limited") {
        if (!task.isMissable) return false;
      } else if (kind !== "all" && task.taskType !== kind) {
        return false;
      }
      if (hideDone && evaluator.taskDone(task)) return false;
      if (q) {
        const hay = `${ch?.title || ""} ${task.title} ${task.introduction || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [bundle.tasks, chapterMap, evaluator, kind, hideDone, query]);

  return (
    <div className="glass-panel space-y-5 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-bold text-white">全部任务检索</h2>
          <p className="text-xs text-slate-400">跨章节搜索并筛选任务，点击章节名称可直接跳转定位</p>
        </div>
        <span className="rounded-full bg-white/10 px-3 py-1 font-mono text-xs text-slate-200">
          {visibleTasks.length} 项匹配
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="搜索任务名称或章节..."
            className="glass-input pl-9"
          />
        </div>

        <select
          value={kind}
          onChange={(e) => setKind(e.target.value)}
          className="glass-input h-9 rounded-xl px-3 text-xs"
        >
          <option value="all">全部类型</option>
          <option value="story">主线</option>
          <option value="side">支线</option>
          <option value="recommended">推荐</option>
          <option value="collect">收集</option>
          <option value="limited">仅易错过</option>
        </select>

        <label className="glass-subtle flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-xs text-slate-200">
          <Checkbox checked={hideDone} onCheckedChange={(v) => setHideDone(Boolean(v))} />
          <span>隐藏已完成</span>
        </label>
      </div>

      <div className="space-y-2">
        {visibleTasks.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-8 text-center text-sm text-slate-400">
            没有符合条件的任务记录
          </div>
        ) : (
          visibleTasks.map((task) => {
            const ch = chapterMap.get(task.chapterKey);
            const done = evaluator.taskDone(task);
            const synced = evaluator.isCategorySyncedForTask(task);
            const review = evaluator.taskReviewProgress(task);
            return (
              <div key={task.key} className="glass-card flex items-start justify-between gap-3 rounded-2xl p-3.5">
                <label className="flex min-w-0 flex-1 cursor-pointer items-start gap-3">
                  <Checkbox
                    checked={done}
                    disabled={Boolean(review || synced)}
                    onCheckedChange={(v) => onToggleTask(task, Boolean(v))}
                    className="mt-0.5"
                  />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-sm font-medium ${done ? "line-through text-slate-400" : "text-white"}`}>
                        {task.title}
                      </span>
                      <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
                        {TYPE_LABEL[task.taskType || ""] || task.taskType}
                      </span>
                      {task.isMissable && (
                        <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200">
                          易错过
                        </span>
                      )}
                    </div>
                    {task.introduction && (
                      <p className="text-xs text-slate-400">{task.introduction}</p>
                    )}
                  </div>
                </label>

                <div className="flex shrink-0 items-center gap-2">
                  {ch && (
                    <button
                      type="button"
                      onClick={() => onJumpToChapter(ch.key)}
                      className="rounded-full bg-white/8 px-2.5 py-1 text-[11px] text-sky-300 hover:bg-white/15"
                    >
                      {ch.title}
                    </button>
                  )}
                  {task.hint && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        onOpenDetail({
                          title: task.title,
                          subtitle: ch?.title,
                          text: task.hint,
                          links: task.sourceUrl ? [{ label: "参考攻略", url: task.sourceUrl }] : [],
                        })
                      }
                      className="h-7 rounded-full border border-white/10 bg-white/5 px-2.5 text-[11px]"
                    >
                      提示
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
