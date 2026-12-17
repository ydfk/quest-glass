import { useMemo, useState } from "react";
import { Ban, EyeOff, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { Button } from "@/components/ui/button";
import type { GameBundle, TaskItem } from "@/types/game";
import type { GameProgressState } from "@/features/progress/types";
import type { createRuleEvaluator } from "@/features/rule-engine/evaluate";
import {
  getTaskLinkedItems,
  type LinkedProgressItem,
  type SpoilerContext,
} from "@/features/rule-engine/spoiler";
import type { GuideDetailData } from "./detail-drawer";

interface TasksViewProps {
  bundle: GameBundle;
  progress: GameProgressState;
  evaluator: ReturnType<typeof createRuleEvaluator>;
  spoilerCtx: SpoilerContext;
  onToggleSpoilerFree: (enabled: boolean) => void;
  onToggleTask: (task: TaskItem, checked: boolean) => void;
  onToggleLinkedItem: (item: LinkedProgressItem, checked: boolean) => void;
  onJumpToChapter: (chapterKey: string) => void;
  onOpenDetail: (detail: GuideDetailData) => void;
}

const TYPE_LABEL: Record<string, string> = {
  story: "主线",
  side: "支线",
  recommended: "推荐",
  collect: "收集",
  stranger: "陌生人/角色线",
};

export function TasksView({
  bundle,
  progress,
  evaluator,
  spoilerCtx,
  onToggleSpoilerFree,
  onToggleTask,
  onToggleLinkedItem,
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

  const { visibleTasks, spoilerHiddenCount } = useMemo(() => {
    const q = query.trim().toLowerCase();
    let hidden = 0;
    const list = bundle.tasks.filter((task) => {
      const ch = chapterMap.get(task.chapterKey);
      if (ch && !evaluator.chapterVisible(ch)) return false;
      if (!evaluator.taskVisible(task)) return false;
      if (spoilerCtx.isChapterSpoilerLocked(task.chapterKey)) {
        hidden++;
        return false;
      }
      if (kind === "limited") {
        if (!task.isMissable) return false;
      } else if (kind === "irreversible") {
        if (!task.rulePayload?.isIrreversible) return false;
      } else if (kind === "ending") {
        if (!task.rulePayload?.affectsEnding) return false;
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
    return { visibleTasks: list, spoilerHiddenCount: hidden };
  }, [bundle.tasks, chapterMap, evaluator, spoilerCtx, kind, hideDone, query]);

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

      {spoilerHiddenCount > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-100">
          <span className="flex items-center gap-1.5">
            <EyeOff className="h-3.5 w-3.5 text-emerald-300" />
            防剧透模式已隐藏后续未到达章节的 {spoilerHiddenCount} 项任务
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
          <option value="stranger">陌生人与角色线</option>
          <option value="irreversible">仅不可逆节点</option>
          <option value="limited">仅易错过</option>
          <option value="ending">仅影响结局</option>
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
            const isIrreversible = Boolean(task.rulePayload?.isIrreversible);
            const linkedItems = !evaluator.isOcarina ? getTaskLinkedItems(bundle, progress, task) : [];

            return (
              <div
                key={task.key}
                className={`glass-card space-y-2.5 rounded-2xl p-3.5 ${
                  isIrreversible ? "border-rose-400/40 bg-rose-950/20" : ""
                }`}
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
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-sm font-medium ${done ? "line-through text-slate-400" : "text-white"}`}
                        >
                          {task.title}
                        </span>
                        <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-slate-300">
                          {TYPE_LABEL[task.taskType || ""] || task.taskType}
                        </span>
                        {isIrreversible && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-rose-400/45 bg-rose-500/25 px-2 py-0.5 text-[10px] font-semibold text-rose-100">
                            <Ban className="h-2.5 w-2.5" />
                            不可逆节点
                          </span>
                        )}
                        {task.isMissable && (
                          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200">
                            易错过
                          </span>
                        )}
                        {task.rulePayload?.affectsEnding && (
                          <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] text-rose-200">
                            影响结局
                          </span>
                        )}
                      </div>
                      {task.introduction && (
                        <p className="text-xs text-slate-400">{task.introduction}</p>
                      )}
                      {isIrreversible && task.rulePayload?.irreversibleNote && (
                        <p className="rounded-lg border border-rose-400/25 bg-rose-500/10 px-2.5 py-1 text-[11px] text-rose-200">
                          不可逆警示：{task.rulePayload.irreversibleNote}
                        </p>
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
                            spoilerText: task.rulePayload?.endingNote,
                            spoilerLabel: "结局分歧影响说明",
                            linkedKeys: linkedItems.map((i) => i.key),
                            linkedTitle: "关联条目（可直接勾选）",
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

                {linkedItems.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 border-t border-white/8 pt-2">
                    <span className="text-[11px] font-medium text-amber-200/90">关联条目：</span>
                    {linkedItems.map((item) => (
                      <label
                        key={`${item.kind}-${item.key}`}
                        title={item.hint || item.title}
                        className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] transition ${
                          item.checked
                            ? "border-emerald-400/30 bg-emerald-500/15 text-emerald-200"
                            : "border-white/15 bg-black/30 text-slate-200 hover:border-amber-300/40"
                        }`}
                      >
                        <Checkbox
                          checked={item.checked}
                          onCheckedChange={(v) => onToggleLinkedItem(item, Boolean(v))}
                          className="h-3.5 w-3.5"
                        />
                        <span className={`rounded px-1.5 text-[10px] ${item.badgeClass}`}>
                          {item.typeLabel}
                        </span>
                        <span className={item.checked ? "line-through opacity-75" : ""}>
                          {item.title}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
