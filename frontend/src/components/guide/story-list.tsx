import { useRef, useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { TaskItem } from "@/types/game";

const PAGE_SIZE = 8;

export function StoryList({
  tasks,
  renderTask,
}: {
  tasks: TaskItem[];
  renderTask: (task: TaskItem) => ReactNode;
}) {
  const [page, setPage] = useState(1);
  const list = useRef<HTMLDivElement>(null);
  const pages = Math.ceil(tasks.length / PAGE_SIZE);
  const current = Math.min(page, pages);
  const start = (current - 1) * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, tasks.length);

  function turnPage(next: number) {
    if (next === current) return;
    setPage(next);
    list.current?.focus({ preventScroll: true });
    list.current?.scrollIntoView?.({ block: "start" });
  }

  if (!tasks.length) return <p className="text-sm text-slate-400">没有符合条件的主线任务。</p>;

  const arrow =
    "inline-flex h-9 items-center justify-center gap-1 rounded-lg bg-white/10 px-2 font-medium hover:bg-white/20 disabled:cursor-default disabled:opacity-40";
  return (
    <div className="space-y-3">
      <div ref={list} tabIndex={-1} className="scroll-mt-28 space-y-2 outline-none">
        {tasks.slice(start, end).map(renderTask)}
      </div>
      {pages > 1 && (
        <nav
          aria-label="主线分页"
          className="sticky bottom-3 z-10 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--qg-border)] bg-[var(--qg-panel)] p-2 text-xs text-white shadow-[0_-8px_24px_-8px_#0008,0_8px_18px_#0005] sm:px-3"
        >
          <span aria-live="polite" className="w-full text-center tabular-nums sm:w-auto">
            第 {current} / {pages} 页
            <span className="ml-2 text-[var(--qg-muted)]">
              第 {start + 1}–{end} 项，共 {tasks.length} 项
            </span>
          </span>
          <div className="flex w-full items-center justify-between gap-1 sm:w-auto">
            <button
              type="button"
              className={arrow}
              disabled={current === 1}
              onClick={() => turnPage(current - 1)}
            >
              <ChevronLeft className="size-4" />
              上一页
            </button>
            <div className="hidden flex-wrap justify-center gap-1 sm:flex">
              {Array.from({ length: pages }, (_, idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`第 ${idx + 1} 页`}
                  aria-current={current === idx + 1 ? "page" : undefined}
                  onClick={() => turnPage(idx + 1)}
                  className="size-9 rounded-lg font-semibold tabular-nums hover:bg-white/10 aria-[current=page]:bg-[var(--qg-primary)] aria-[current=page]:text-[var(--qg-accent-fg)]"
                >
                  {idx + 1}
                </button>
              ))}
            </div>
            <select
              value={current}
              aria-label="跳到指定页"
              onChange={(event) => turnPage(Number(event.target.value))}
              className="h-9 rounded-lg bg-[var(--qg-primary)] px-1 font-semibold text-[var(--qg-accent-fg)] sm:hidden"
            >
              {Array.from({ length: pages }, (_, idx) => (
                <option key={idx} value={idx + 1}>
                  第 {idx + 1} 页
                </option>
              ))}
            </select>
            <button
              type="button"
              className={arrow}
              disabled={current === pages}
              onClick={() => turnPage(current + 1)}
            >
              下一页
              <ChevronRight className="size-4" />
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
